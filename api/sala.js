// Función de servidor (Vercel) para los juegos con PIN: cada participante responde desde su celular.
// Tipos de pregunta: «opc» (2 a 4 opciones), «num» (un número: puntos por cercanía) y «texto» (escribir la palabra).
// Modos de juego: «normal», «apuesta» (¿Seguro?: doble o −500), «cofres» (premio sorpresa al acertar)
// y «supervivencia» (tres vidas; quien las pierde todas queda eliminado).
// Guarda las salas en Upstash Redis (Vercel → Storage / Marketplace → Upstash for Redis), que crea las
// variables KV_REST_API_URL y KV_REST_API_TOKEN (también se aceptan UPSTASH_REDIS_REST_URL/_TOKEN).
// Las salas se borran solas a las 4 horas.
//
// GET  /api/sala?pin=123456               → estado público de la sala (lo consultan los celulares)
// POST /api/sala { accion: "crear" | "unirse" | "panel" | "pregunta" | "responder" | "cerrar" | "fin", ... }
//
// La respuesta correcta de cada pregunta se guarda aparte y solo se publica al cerrar la pregunta;
// el tiempo de cada respuesta se mide con el reloj del servidor.

const URL_DB = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN_DB = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const TTL = 4 * 60 * 60; // segundos
const MAX_JUGADORES = 200;

const K = {
  estado: (pin) => `pf:s:${pin}`,
  host: (pin) => `pf:h:${pin}`,
  correcta: (pin) => `pf:c:${pin}`,
  jugadores: (pin) => `pf:j:${pin}`,
  respuestas: (pin, k) => `pf:r:${pin}:${k}`,
  pulsador: (pin) => `pf:p:${pin}`,
};

// Varios comandos de Redis en una sola llamada (API REST de Upstash).
async function db(...cmds) {
  const r = await fetch(URL_DB + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN_DB, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('db ' + r.status);
  const out = await r.json();
  return out.map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}

const puntosRapidez = (seg, total) => Math.round(1000 * (1 - Math.min(seg, total) / total / 2));
const bonoRacha = (r) => Math.min(500, Math.max(0, r - 1) * 100);
const azar = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const MODOS = ['normal', 'apuesta', 'cofres', 'supervivencia'];
const VIDAS = 3;
const normal = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]/g, '');
const texto = (s, max) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);

function hashAObjeto(arr) { // HGETALL devuelve [campo, valor, campo, valor…]
  const o = {};
  for (let i = 0; arr && i < arr.length; i += 2) { try { o[arr[i]] = JSON.parse(arr[i + 1]); } catch { /* ignorar */ } }
  return o;
}

async function esHost(pin, token) {
  const [h] = await db(['GET', K.host(pin)]);
  return h && token && h === token;
}


function ranking(jug, modo) {
  const vidas = (j) => (modo === 'supervivencia' ? (j.vidas ?? VIDAS) : 0);
  return Object.entries(jug).map(([id, j]) => ({ id, ...j })).sort((a, b) => vidas(b) - vidas(a) || b.pts - a.pts || a.n.localeCompare(b.n));
}
// En supervivencia, el puesto considera primero las vidas que quedan.
const clave = (j, modo) => (modo === 'supervivencia' ? (j.vidas ?? VIDAS) * 1e9 : 0) + j.pts;
const puestoEn = (orden, j, modo) => 1 + orden.filter((x) => clave(x, modo) > clave(j, modo)).length;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_DB || !TOKEN_DB) return res.status(503).json({ error: 'sin_servicio' });

  try {
    if (req.method === 'GET') {
      const pin = String(req.query.pin || '');
      if (!/^\d{6}$/.test(pin)) return res.status(400).json({ error: 'pin' });
      const [e] = await db(['GET', K.estado(pin)]);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.status(200).send('{"ahora":' + Date.now() + ',"e":' + (e || 'null') + '}');
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'metodo' });

    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const pin = String(b.pin || '');
    if (b.accion !== 'crear' && !/^\d{6}$/.test(pin)) return res.status(400).json({ error: 'pin' });

    switch (b.accion) {
      case 'crear': {
        const token = azar(24);
        for (let i = 0; i < 8; i++) {
          const nuevo = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
          const [ok] = await db(['SET', K.host(nuevo), token, 'NX', 'EX', TTL]);
          if (ok === 'OK') {
            const modo = MODOS.includes(b.modo) ? b.modo : 'normal';
            const estado = b.tipo === 'pulsador'
              ? { fase: 'lobby', tipo: 'pulsador', v: 0, juego: texto(b.juego, 40) || 'Botón rojo', equipos: (b.equipos || []).slice(0, 8).map((x) => texto(x, 24)) }
              : { fase: 'lobby', k: -1, total: Math.min(40, Math.max(1, Number(b.total) || 10)), seg: Math.min(60, Math.max(5, Number(b.seg) || 20)),
              modo, juego: texto(b.juego, 40) || 'Concurso en vivo' };
            await db(['SET', K.estado(nuevo), JSON.stringify(estado), 'EX', TTL]);
            return res.status(200).json({ pin: nuevo, token });
          }
        }
        return res.status(503).json({ error: 'sin_pin' });
      }

      case 'unirse': {
        const nombre = texto(b.nombre, 24);
        if (!nombre) return res.status(400).json({ error: 'nombre' });
        const [e, n] = await db(['GET', K.estado(pin)], ['HLEN', K.jugadores(pin)]);
        if (!e) return res.status(404).json({ error: 'sala' });
        if (JSON.parse(e).fase === 'fin') return res.status(410).json({ error: 'terminada' });
        if (n >= MAX_JUGADORES) return res.status(409).json({ error: 'llena' });
        const id = azar(10);
        const eq = Number.isInteger(b.equipo) && b.equipo >= 0 && b.equipo < 8 ? b.equipo : null;
        await db(['HSET', K.jugadores(pin), id, JSON.stringify({ n: nombre, pts: 0, racha: 0, vidas: VIDAS, eq })], ['EXPIRE', K.jugadores(pin), TTL]);
        return res.status(200).json({ id, nombre });
      }

      case 'responder': {
        const id = texto(b.id, 12), k = Number(b.k);
        if (!id) return res.status(400).json({ error: 'datos' });
        const [e, jr] = await db(['GET', K.estado(pin)], ['HGET', K.jugadores(pin), id]);
        if (!e || !jr) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e);
        const ms = Date.now() - est.inicio;
        if (est.fase !== 'pregunta' || est.k !== k || ms > (est.seg + 1.5) * 1000) return res.status(409).json({ error: 'tarde' });
        if (est.modo === 'supervivencia' && (JSON.parse(jr).vidas ?? VIDAS) <= 0) return res.status(409).json({ error: 'eliminado' });
        const tipo = est.q.tipo || 'opc';
        const r = { ms, seguro: !!b.seguro };
        if (tipo === 'opc') { const o = Number(b.o); if (!(o >= 0 && o < est.q.opciones.length)) return res.status(400).json({ error: 'datos' }); r.o = o; }
        else if (tipo === 'num') { const v = Number(b.v); if (!Number.isFinite(v)) return res.status(400).json({ error: 'datos' }); r.v = v; }
        else { r.txt = texto(b.txt, 60); if (!r.txt) return res.status(400).json({ error: 'datos' }); }
        const [nuevo] = await db(['HSETNX', K.respuestas(pin, k), id, JSON.stringify(r)], ['EXPIRE', K.respuestas(pin, k), TTL]);
        return res.status(200).json({ ok: true, repetida: nuevo === 0 });
      }

      // ── Botón rojo (juego por equipos): cada participante elige su equipo y pulsa; gana el primero en llegar.
      case 'equipo': {
        const id = texto(b.id, 12), eq = Number(b.eq);
        const [e, jr] = await db(['GET', K.estado(pin)], ['HGET', K.jugadores(pin), id]);
        if (!e || !jr) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e);
        if (!(Number.isInteger(eq) && eq >= 0 && eq < (est.equipos || []).length)) return res.status(400).json({ error: 'datos' });
        await db(['HSET', K.jugadores(pin), id, JSON.stringify({ ...JSON.parse(jr), eq })]);
        return res.status(200).json({ ok: true });
      }

      case 'pulsar': {
        const id = texto(b.id, 12);
        const [e, jr] = await db(['GET', K.estado(pin)], ['HGET', K.jugadores(pin), id]);
        if (!e || !jr) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e), j = JSON.parse(jr);
        if (est.fase !== 'pulsador' || est.v !== Number(b.v)) return res.status(409).json({ error: 'tarde' });
        if (!(est.activos || []).includes(j.eq)) return res.status(409).json({ error: 'no_turno' });
        const ms = Date.now() - (est.inicio || Date.now());
        const [ok] = await db(['SET', K.pulsador(pin), JSON.stringify({ id, n: j.n, eq: j.eq, ms, v: est.v }), 'NX', 'EX', TTL]);
        return res.status(200).json({ primero: ok === 'OK', ms });
      }

      case 'publicar': { // quien facilita publica el estado del botón rojo (abrir pulsadores, turno, resultado, llave, fin)
        if (!(await esHost(pin, b.token))) return res.status(403).json({ error: 'token' });
        const pub = b.estado || {};
        const json = JSON.stringify(pub);
        if (json.length > 6000) return res.status(400).json({ error: 'grande' });
        const nuevo = { ...pub, tipo: 'pulsador', inicio: Date.now() };
        const cmds = [['SET', K.estado(pin), JSON.stringify(nuevo), 'EX', TTL]];
        if (pub.fase === 'pulsador') cmds.unshift(['DEL', K.pulsador(pin)]);
        await db(...cmds);
        return res.status(200).json({ ok: true, inicio: nuevo.inicio });
      }

      // ── Acciones de quien facilita (requieren el token de la sala)
      case 'panel': {
        if (!(await esHost(pin, b.token))) return res.status(403).json({ error: 'token' });
        const [e] = await db(['GET', K.estado(pin)]);
        const est = e ? JSON.parse(e) : null;
        const [jug, resp] = await db(['HGETALL', K.jugadores(pin)], ['HLEN', K.respuestas(pin, est ? est.k : -1)]);
        const lista = Object.entries(hashAObjeto(jug)).map(([id, j]) => ({ id, n: j.n, eq: j.eq ?? null }));
        let pulsador = null;
        if (est && est.tipo === 'pulsador') { const [p] = await db(['GET', K.pulsador(pin)]); pulsador = p ? JSON.parse(p) : null; }
        return res.status(200).json({ jugadores: lista, respuestas: resp || 0, pulsador });
      }

      case 'pregunta': {
        if (!(await esHost(pin, b.token))) return res.status(403).json({ error: 'token' });
        const q = b.q || {}; const sol = b.sol || { correcta: b.correcta };
        const tipo = ['opc', 'num', 'texto'].includes(q.tipo) ? q.tipo : 'opc';
        const pub = { tipo, q: texto(q.q, 400), t: texto(q.t, 4), p: texto(q.p, 12) };
        let guarda;
        if (tipo === 'opc') {
          pub.opciones = (q.opciones || []).slice(0, 4).map((s) => texto(s, 220));
          const c = Number(sol.correcta);
          if (pub.opciones.length < 2 || !(c >= 0 && c < pub.opciones.length)) return res.status(400).json({ error: 'pregunta' });
          guarda = { correcta: c };
        } else if (tipo === 'num') {
          pub.min = Number(q.min); pub.max = Number(q.max); pub.paso = Number(q.paso) || 1; pub.unidad = texto(q.unidad, 20);
          const valor = Number(sol.valor), tol = Math.max(0, Number(sol.tol) || 0);
          if (![pub.min, pub.max, valor].every(Number.isFinite) || pub.max <= pub.min) return res.status(400).json({ error: 'pregunta' });
          guarda = { valor, tol };
        } else {
          pub.pista = texto(q.pista, 40);
          const acepta = (sol.acepta || []).map((s) => texto(s, 60)).filter(Boolean).slice(0, 6);
          if (!acepta.length) return res.status(400).json({ error: 'pregunta' });
          guarda = { acepta };
        }
        guarda.explica = texto(b.explica, 400);
        const [e] = await db(['GET', K.estado(pin)]);
        if (!e) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e);
        const k = Number(b.k);
        const nuevo = { fase: 'pregunta', k, total: est.total, seg: est.seg, modo: est.modo, juego: est.juego, inicio: Date.now(), q: pub };
        await db(['SET', K.correcta(pin), JSON.stringify(guarda), 'EX', TTL], ['DEL', K.respuestas(pin, k)],
          ['SET', K.estado(pin), JSON.stringify(nuevo), 'EX', TTL]);
        return res.status(200).json({ ok: true, inicio: nuevo.inicio });
      }

      case 'cerrar': {
        if (!(await esHost(pin, b.token))) return res.status(403).json({ error: 'token' });
        const [e, c] = await db(['GET', K.estado(pin)], ['GET', K.correcta(pin)]);
        if (!e) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e);
        if (est.fase !== 'pregunta') return res.status(200).json(est); // ya estaba cerrada
        let sol; try { sol = JSON.parse(c); } catch { sol = { correcta: Number(c) }; }
        if (typeof sol === 'number') sol = { correcta: sol };
        const tipo = est.q.tipo || 'opc', modo = est.modo || 'normal';
        const [jugRaw, respRaw] = await db(['HGETALL', K.jugadores(pin)], ['HGETALL', K.respuestas(pin, est.k)]);
        const jug = hashAObjeto(jugRaw), resp = hashAObjeto(respRaw);
        const dist = tipo === 'opc' ? est.q.opciones.map(() => 0) : null; const valores = []; const gan = {};
        const rangoNum = tipo === 'num' ? (est.q.max - est.q.min) : 1;
        const antes = ranking(jug, modo); // para los robos de los cofres
        for (const [id, j] of Object.entries(jug)) {
          const r = resp[id];
          const vivo = modo !== 'supervivencia' || (j.vidas ?? VIDAS) > 0;
          let ok = false, base = 0, err = null;
          if (r && tipo === 'opc') { dist[r.o]++; ok = r.o === sol.correcta; base = ok ? puntosRapidez(r.ms / 1000, est.seg) : 0; }
          else if (r && tipo === 'num') {
            valores.push(r.v); err = Math.abs(r.v - sol.valor); ok = err <= sol.tol;
            const cerca = Math.max(0, 1 - err / Math.max(1, rangoNum / 4));
            base = ok ? 1000 : Math.round(700 * cerca);
          } else if (r) { ok = (sol.acepta || []).some((a) => normal(a) === normal(r.txt)); base = ok ? puntosRapidez(r.ms / 1000, est.seg) : 0; }
          j.racha = ok ? (j.racha || 0) + 1 : 0;
          let gana = base + (ok ? bonoRacha(j.racha) : 0);
          const g = { ok, respondio: !!r, o: r && r.o != null ? r.o : null, v: r && r.v != null ? r.v : null, txt: r && r.txt ? r.txt : null, err };
          if (modo === 'apuesta' && r && r.seguro) { g.seguro = true; gana = ok ? gana * 2 : -500; }
          if (modo === 'supervivencia' && vivo && !ok) { j.vidas = Math.max(0, (j.vidas ?? VIDAS) - 1); g.pierde = true; }
          if (modo === 'supervivencia' && !vivo) { gana = 0; g.eliminado = true; }
          j.pts = Math.max(0, (j.pts || 0) + gana);
          g.gana = gana; gan[id] = g;
        }
        if (modo === 'cofres') { // premio sorpresa para cada acierto: ×2, +500, robo al primero o nada
          for (const [id, g] of Object.entries(gan)) {
            if (!g.ok) continue;
            const x = crypto.getRandomValues(new Uint8Array(1))[0] / 256;
            const j = jug[id];
            if (x < 0.3) { j.pts += g.gana; g.gana *= 2; g.efecto = 'doble'; }
            else if (x < 0.6) { j.pts += 500; g.gana += 500; g.efecto = 'bono'; }
            else if (x < 0.8) {
              const lider = antes.find((a) => a.id !== id && jug[a.id] && jug[a.id].pts > 0);
              if (lider) { const robo = Math.min(1500, Math.round(jug[lider.id].pts * 0.2)); jug[lider.id].pts -= robo; j.pts += robo; g.gana += robo; g.efecto = 'robo'; g.a = jug[lider.id].n; g.robo = robo; if (gan[lider.id]) gan[lider.id].robado = { por: j.n, robo }; }
              else g.efecto = 'vacio';
            } else g.efecto = 'vacio';
          }
        }
        const orden = ranking(jug, modo);
        orden.forEach((j) => Object.assign(gan[j.id], { pts: j.pts, puesto: puestoEn(orden, j, modo), racha: j.racha, vidas: j.vidas ?? VIDAS }));
        const publica = tipo === 'opc' ? { correcta: sol.correcta } : tipo === 'num' ? { valor: sol.valor, tol: sol.tol } : { acepta: sol.acepta };
        const nuevo = { ...est, fase: 'resultado', ...publica, explica: sol.explica || '', dist, valores: valores.slice(0, 200),
          aciertos: Object.values(gan).filter((g) => g.ok).length,
          vivos: modo === 'supervivencia' ? orden.filter((j) => (j.vidas ?? VIDAS) > 0).length : undefined,
          jugadores: orden.length, tabla: orden.slice(0, 8).map((j) => ({ id: j.id, n: j.n, pts: j.pts, racha: j.racha, vidas: j.vidas ?? VIDAS })), gan };
        const hset = ['HSET', K.jugadores(pin)];
        for (const [id, j] of Object.entries(jug)) hset.push(id, JSON.stringify(j));
        const cmds = [['SET', K.estado(pin), JSON.stringify(nuevo), 'EX', TTL]];
        if (hset.length > 2) cmds.unshift(hset);
        await db(...cmds);
        return res.status(200).json(nuevo);
      }

      case 'fin': {
        if (!(await esHost(pin, b.token))) return res.status(403).json({ error: 'token' });
        const [e, jugRaw] = await db(['GET', K.estado(pin)], ['HGETALL', K.jugadores(pin)]);
        if (!e) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e); const modo = est.modo || 'normal';
        const orden = ranking(hashAObjeto(jugRaw), modo);
        const gan = {}; orden.forEach((j) => { gan[j.id] = { pts: j.pts, puesto: puestoEn(orden, j, modo), vidas: j.vidas ?? VIDAS }; });
        const nuevo = { fase: 'fin', total: est.total, modo, juego: est.juego, jugadores: orden.length,
          tabla: orden.slice(0, 8).map((j) => ({ id: j.id, n: j.n, pts: j.pts, vidas: j.vidas ?? VIDAS })), gan };
        await db(['SET', K.estado(pin), JSON.stringify(nuevo), 'EX', 30 * 60]);
        return res.status(200).json(nuevo);
      }

      default:
        return res.status(400).json({ error: 'accion' });
    }
  } catch (err) {
    console.error('sala', err);
    return res.status(500).json({ error: 'servidor' });
  }
}
