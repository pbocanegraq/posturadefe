// Función de servidor (Vercel) para el «Concurso con PIN»: cada participante responde desde su celular.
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

// Empates comparten puesto: 1 + cuántos tienen más puntos.
const puesto = (orden, pts) => 1 + orden.filter((x) => x.pts > pts).length;

function ranking(jug) {
  return Object.entries(jug).map(([id, j]) => ({ id, ...j })).sort((a, b) => b.pts - a.pts || a.n.localeCompare(b.n));
}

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
            const estado = { fase: 'lobby', k: -1, total: Math.min(30, Math.max(1, Number(b.total) || 10)), seg: Math.min(60, Math.max(5, Number(b.seg) || 20)) };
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
        await db(['HSET', K.jugadores(pin), id, JSON.stringify({ n: nombre, pts: 0, racha: 0 })], ['EXPIRE', K.jugadores(pin), TTL]);
        return res.status(200).json({ id, nombre });
      }

      case 'responder': {
        const o = Number(b.o), id = texto(b.id, 12), k = Number(b.k);
        if (!(o >= 0 && o <= 3) || !id) return res.status(400).json({ error: 'datos' });
        const [e, existe] = await db(['GET', K.estado(pin)], ['HEXISTS', K.jugadores(pin), id]);
        if (!e || !existe) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e);
        const ms = Date.now() - est.inicio;
        if (est.fase !== 'pregunta' || est.k !== k || ms > (est.seg + 1.5) * 1000) return res.status(409).json({ error: 'tarde' });
        const [nuevo] = await db(['HSETNX', K.respuestas(pin, k), id, JSON.stringify({ o, ms })], ['EXPIRE', K.respuestas(pin, k), TTL]);
        return res.status(200).json({ ok: true, repetida: nuevo === 0 });
      }

      // ── Acciones de quien facilita (requieren el token de la sala)
      case 'panel': {
        if (!(await esHost(pin, b.token))) return res.status(403).json({ error: 'token' });
        const [e] = await db(['GET', K.estado(pin)]);
        const est = e ? JSON.parse(e) : null;
        const [jug, resp] = await db(['HGETALL', K.jugadores(pin)], ['HLEN', K.respuestas(pin, est ? est.k : -1)]);
        const lista = Object.entries(hashAObjeto(jug)).map(([id, j]) => ({ id, n: j.n }));
        return res.status(200).json({ jugadores: lista, respuestas: resp || 0 });
      }

      case 'pregunta': {
        if (!(await esHost(pin, b.token))) return res.status(403).json({ error: 'token' });
        const q = b.q || {};
        const opciones = (q.opciones || []).slice(0, 4).map((s) => texto(s, 220));
        const correcta = Number(b.correcta);
        if (opciones.length !== 4 || !(correcta >= 0 && correcta <= 3)) return res.status(400).json({ error: 'pregunta' });
        const [e] = await db(['GET', K.estado(pin)]);
        if (!e) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e);
        const k = Number(b.k);
        const nuevo = { fase: 'pregunta', k, total: est.total, seg: est.seg, inicio: Date.now(),
          q: { q: texto(q.q, 400), opciones, t: texto(q.t, 4), p: texto(q.p, 12) } };
        await db(['SET', K.correcta(pin), String(correcta), 'EX', TTL], ['DEL', K.respuestas(pin, k)],
          ['SET', K.estado(pin), JSON.stringify(nuevo), 'EX', TTL]);
        return res.status(200).json({ ok: true, inicio: nuevo.inicio });
      }

      case 'cerrar': {
        if (!(await esHost(pin, b.token))) return res.status(403).json({ error: 'token' });
        const [e, c] = await db(['GET', K.estado(pin)], ['GET', K.correcta(pin)]);
        if (!e) return res.status(404).json({ error: 'sala' });
        const est = JSON.parse(e);
        if (est.fase !== 'pregunta') return res.status(200).json(est); // ya estaba cerrada
        const correcta = Number(c);
        const [jugRaw, respRaw] = await db(['HGETALL', K.jugadores(pin)], ['HGETALL', K.respuestas(pin, est.k)]);
        const jug = hashAObjeto(jugRaw), resp = hashAObjeto(respRaw);
        const dist = [0, 0, 0, 0]; const gan = {};
        for (const [id, j] of Object.entries(jug)) {
          const r = resp[id];
          if (r) dist[r.o]++;
          const ok = !!r && r.o === correcta;
          j.racha = ok ? (j.racha || 0) + 1 : 0;
          const gana = ok ? puntosRapidez(r.ms / 1000, est.seg) + bonoRacha(j.racha) : 0;
          j.pts = (j.pts || 0) + gana;
          gan[id] = { ok, gana, respondio: !!r, o: r ? r.o : null };
        }
        const orden = ranking(jug);
        orden.forEach((j) => Object.assign(gan[j.id], { pts: j.pts, puesto: puesto(orden, j.pts), racha: j.racha }));
        const nuevo = { ...est, fase: 'resultado', correcta, dist, jugadores: orden.length,
          tabla: orden.slice(0, 8).map((j) => ({ id: j.id, n: j.n, pts: j.pts, racha: j.racha })), gan };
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
        const orden = ranking(hashAObjeto(jugRaw));
        const gan = {}; orden.forEach((j) => { gan[j.id] = { pts: j.pts, puesto: puesto(orden, j.pts) }; });
        const nuevo = { fase: 'fin', total: JSON.parse(e).total, jugadores: orden.length,
          tabla: orden.slice(0, 8).map((j) => ({ id: j.id, n: j.n, pts: j.pts })), gan };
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
