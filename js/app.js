/* Postura de Fe · lógica de la app (sin dependencias).
   Rutas: #inicio · #simulacro[-<tema>] · #juegos[-<juego>] · #dinamicas · #folleto[-<pág>]
   window.MODO_ARTEFACTO = true oculta lo que no funciona dentro de un artefacto de Claude (PDF, imprimir). */
(() => {
"use strict";
const B = window.BANCO, FOLLETO = window.FOLLETO || [];
const DES = B.desfase, TOTAL = B.total_paginas;
const ART = !!window.MODO_ARTEFACTO;
const $ = (s, r = document) => r.querySelector(s);
const app = $("#app");

// ───────────────────────────────────────── utilidades
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (typeof attrs === "string") e.className = attrs;
  else if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const LETRAS = "ABCDEFGH";
const temaNombre = t => B.temas[t].nombre;
const rango = p => { p = String(p); if (p.includes("-")) { const [a, b] = p.split("-").map(Number); const r = []; for (let i = a; i <= b; i++) r.push(i); return r; } return [Number(p)]; };
const locTxt = p => (String(p).includes("-") ? "págs. " : "pág. ") + p;
const fmtTime = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60); return m + ":" + String(s % 60).padStart(2, "0"); };
const ls = {
  get(k, d) { try { const v = localStorage.getItem("pf_" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("pf_" + k, JSON.stringify(v)); } catch {} },
};
function toast(msg) {
  const t = el("div", "toast", msg); document.body.append(t); setTimeout(() => t.remove(), 2200);
}
function confeti(n = 90) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = el("div", "confeti"); const col = ["#E2A93B", "#F4C96B", "#D24F76", "#2F7A4C", "#2A3380", "#fff"];
  for (let i = 0; i < n; i++) {
    const s = el("i"); s.style.left = Math.random() * 100 + "%"; s.style.background = pick(col);
    s.style.animationDelay = Math.random() * .8 + "s"; s.style.animationDuration = 1.8 + Math.random() * 1.6 + "s";
    s.style.transform = `rotate(${Math.random() * 360}deg)`; c.append(s);
  }
  document.body.append(c); setTimeout(() => c.remove(), 4200);
}
const ICO = {
  pagina: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
  loto: '<svg viewBox="0 0 48 48" fill="none"><path d="M24 8c4 5 6 10 6 15s-2 9-6 12c-4-3-6-7-6-12s2-10 6-15z" fill="currentColor" opacity=".95"/><path d="M8 20c6 0 11 3 14 8 1 3 1 5 0 7-6-1-11-4-13-9-1-2-1-4-1-6zM40 20c-6 0-11 3-14 8-1 3-1 5 0 7 6-1 11-4 13-9 1-2 1-4 1-6z" fill="currentColor" opacity=".7"/><path d="M6 38c6 2 12 3 18 3s12-1 18-3" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
};
const AUD = (() => { // sonidos sintetizados (sin archivos): se pueden apagar
  let ctx = null, musicaTimer = null;
  const on = () => ls.get("sonido", true);
  const c = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
  function tono(f, dur = .15, tipo = "sine", vol = .12, cuando = 0) {
    if (!on()) return; try {
      const a = c(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + cuando;
      o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
    } catch {}
  }
  return {
    on, toggle() { ls.set("sonido", !on()); if (!on()) this.parar(); return on(); },
    tic() { tono(880, .05, "square", .04); },
    timbre() { tono(740, .18, "square", .09); tono(988, .32, "square", .09, .12); },
    ok() { [523, 659, 784, 1047].forEach((f, i) => tono(f, .22, "triangle", .1, i * .07)); },
    mal() { tono(196, .3, "sawtooth", .06); tono(155, .35, "sawtooth", .05, .12); },
    fanfarria() { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tono(f, .3, "triangle", .11, i * .13)); },
    musica() { // bucle pentatónico suave para el lobby y la cuenta regresiva
      this.parar(); if (!on()) return; const esc = [262, 294, 330, 392, 440, 523, 587, 659]; let i = 0;
      musicaTimer = setInterval(() => { tono(esc[(i * 3 + (i >> 2)) % esc.length], .5, "sine", .05); if (i % 4 === 0) tono(131, .9, "triangle", .05); i++; }, 280);
    },
    parar() { clearInterval(musicaTimer); musicaTimer = null; },
  };
})();

// ───────────────────────────────────────── código QR (librería qrcode-generator, MIT, en js/qrcode.js)
function codigoQR(texto, pie) {
  if (typeof qrcode !== "function") return "";
  const q = qrcode(0, "M"); q.addData(texto); q.make();
  const n = q.getModuleCount(), m = 2; let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="Código QR para unirse"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#0F1330"/></svg>`;
  return el("figure", "qr", el("div", { class: "qr-img", html: svg }), pie ? el("figcaption", null, pie) : "");
}

// ───────────────────────────────────────── visor de páginas (con el fragmento resaltado)
// item.hl = { "<pág impresa>": [[x,y,w,h] en %] }
function pdfDe(impresa) { return impresa + DES; }
function etiquetaPdf(n) { return n === 1 ? "Portada" : n <= DES ? "Índice" : "pág. " + (n - DES); }
function abrirVisor({ paginas, hl = {}, titulo = "Folleto Postura de Fe", inicio = 0, sinResaltar = false }) {
  // paginas: lista de números de página del PDF
  let idx = inicio, zoom = false;
  const prev = document.activeElement;
  const visor = el("div", { class: "visor", role: "dialog", "aria-modal": "true", "aria-label": "Página del folleto" });
  const tit = el("div", "tit");
  const hoja = el("div", "hoja");
  const lienzo = el("div", "lienzo", hoja);
  const bPrev = el("button", { class: "ib", "aria-label": "Página anterior", onclick: () => ir(-1) }, "‹");
  const bNext = el("button", { class: "ib", "aria-label": "Página siguiente", onclick: () => ir(1) }, "›");
  const bZoom = el("button", { class: "ib", "aria-label": "Ampliar", title: "Ampliar", onclick: () => { zoom = !zoom; hoja.classList.toggle("zoom", zoom); } }, "⤢");
  const bPdf = el("a", { class: "ib", title: "Abrir el PDF en esta página", "aria-label": "Abrir el PDF", target: "_blank", rel: "noopener" }, "⇱");
  const bX = el("button", { class: "ib", "aria-label": "Cerrar", onclick: cerrar }, "✕");
  const tabs = el("div", "tabs");
  const nota = el("p", "nota");
  visor.append(el("div", "bar", tit, bPrev, bNext, bZoom, ART ? null : bPdf, bX), tabs, lienzo, nota);
  let lista = paginas.slice();
  function pintar() {
    const n = lista[idx];
    const imp = n - DES;
    tit.replaceChildren(etiquetaPdf(n), el("small", null, titulo));
    zoom = n === 14 + DES && innerWidth < 900; hoja.classList.toggle("zoom", zoom); // el diagrama del Gohonzon se abre ampliado
    hoja.replaceChildren(el("img", { src: `paginas/p${String(n).padStart(2, "0")}.webp`, alt: "Página " + etiquetaPdf(n) + " del folleto" }));
    const rects = sinResaltar ? null : hl[String(imp)];
    if (rects) rects.forEach(([x, y, w, h]) => {
      const d = el("div", "hl"); Object.assign(d.style, { left: (x - .4) + "%", top: (y - .3) + "%", width: (w + .8) + "%", height: (h + .6) + "%" }); hoja.append(d);
    });
    nota.textContent = rects ? "El fragmento que respalda la respuesta está resaltado en dorado."
      : n === 14 + DES ? "El diagrama se entiende como un todo: cada número del esquema corresponde a su explicación en español en las columnas. Usa ⤢ para ampliar." : "";
    if (imp >= 22 && imp <= 27) nota.append(nota.textContent ? " " : "", el("a", { href: "#folleto-audios", class: "nota-audio", onclick: () => cerrar() }, "🎧 Audios para practicar el gongyo (lento y rápido)"));
    bPdf.href = `folleto/postura-de-fe.pdf#page=${n}`;
    bPrev.disabled = n <= 1; bNext.disabled = n >= TOTAL;
    tabs.replaceChildren(...(paginas.length > 1 ? paginas.map((p, i) => el("button", { "aria-pressed": String(lista[idx] === p), onclick: () => { lista = paginas.slice(); idx = i; pintar(); } }, etiquetaPdf(p))) : []));
    lienzo.scrollTop = 0;
    if (rects && rects.length) requestAnimationFrame(() => {
      const img = hoja.querySelector("img");
      const go = () => { const y = rects[0][1] / 100 * hoja.offsetHeight - 80; lienzo.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); };
      img.complete ? go() : img.addEventListener("load", go, { once: true });
    });
  }
  function ir(d) { // navegar libremente por el folleto
    const n = lista[idx] + d; if (n < 1 || n > TOTAL) return;
    if (!lista.includes(n)) { lista = [n]; idx = 0; } else idx = lista.indexOf(n);
    pintar();
  }
  function tecla(e) { if (e.key === "Escape") cerrar(); if (e.key === "ArrowRight") ir(1); if (e.key === "ArrowLeft") ir(-1); }
  function cerrar() { visor.remove(); document.removeEventListener("keydown", tecla); document.body.style.overflow = ""; prev && prev.focus && prev.focus(); }
  document.addEventListener("keydown", tecla);
  document.body.style.overflow = "hidden";
  document.body.append(visor); pintar(); bX.focus();
}
function botonesPagina(item, opts = {}) {
  const pags = rango(item.p);
  const acc = el("div", "acc");
  pags.forEach((imp, i) => acc.append(el("button", { class: "pgbtn", type: "button", html: ICO.pagina + " Ver pág. " + imp,
    onclick: () => abrirVisor({ paginas: pags.map(pdfDe), hl: item.hl || {}, inicio: i, titulo: opts.titulo || "Fragmento que respalda la respuesta", sinResaltar: opts.sinResaltar }) })));
  if (pags.length > 1) acc.append(el("button", { class: "pgbtn", type: "button", html: ICO.pagina + " Ver todas (" + pags.length + ")",
    onclick: () => abrirVisor({ paginas: pags.map(pdfDe), hl: item.hl || {}, titulo: "Páginas completas" }) }));
  return acc;
}
function bloqueCita(item, lbl = "Según el folleto") {
  const frags = String(item.c || "").split(/\s*\[…\]\s*/);
  return el("figure", "cita",
    el("span", "lbl", lbl + " · " + locTxt(item.p)),
    ...frags.map(f => el("p", null, f.replace(/^[«“"‘']|[»”"’']$/g, "").trim())),
    botonesPagina(item));
}

// ───────────────────────────────────────── progreso guardado
function registrar(t, ok) { const s = ls.get("temas", {}); const x = s[t] || { ok: 0, n: 0 }; x.n++; if (ok) x.ok++; s[t] = x; ls.set("temas", s); }
function mejor(juego, v) { const m = ls.get("mejores", {}); if (v != null && (m[juego] == null || v > m[juego])) { m[juego] = v; ls.set("mejores", m); return true; } return false; }

// ───────────────────────────────────────── navegación
const RUTAS = { "": inicio, simulacro, juegos, senderos, dinamicas, folleto, unirse };
let limpiar = [];
function onCleanup(f) { limpiar.push(f); }
function router() {
  limpiar.forEach(f => { try { f(); } catch {} }); limpiar = []; AUD.parar();
  // rutas con nombres simples (#simulacro, #juegos-torre, #folleto-14) para que funcionen también como artefacto
  const h = (location.hash || "").replace(/^#\/?/, "").replace(/\//g, "-");
  let [sec = "", ...resto] = h.split("-"); const sub = resto.join("-");
  if (sec === "inicio") sec = "";
  document.querySelectorAll("[data-nav]").forEach(a => a.setAttribute("aria-current", a.dataset.nav === sec ? "page" : "false"));
  app.replaceChildren();
  (RUTAS[sec] || inicio)(sub);
  window.scrollTo(0, 0);
  const h1 = app.querySelector("h1"); if (h1) h1.setAttribute("tabindex", "-1");
  observarReveal();
}
// ───────────────────────────────────────── JURAMENTO DE LUCHA (visor de la imagen)
function verJuramento() {
  if (document.querySelector(".jur-fondo")) return;
  let zoom = false;
  const img = el("img", { src: "img/juramento-de-lucha.webp", alt: "Juramento de Lucha: «Hoy, una vez más, arde mi alma de pasión, pues vive en mí el corazón de un león, dispuesto a luchar por la felicidad del pueblo, por el bien de la Ley y por mí mismo.» Daisaku Ikeda" });
  const leon = el("figure", "jur-leon", el("img", { src: "img/leon.webp", alt: "León de pie sobre una roca ante un cielo en llamas" }),
    el("figcaption", null, "«…vive en mí el corazón de un león»"));
  const lienzo = el("div", "jur-lienzo", leon, el("div", "jur-doc", img));
  const bZoom = el("button", { class: "jur-b", type: "button", onclick: () => alternar() }, "🔍 Ampliar");
  const cerrar = () => { fondo.remove(); document.removeEventListener("keydown", tecla); document.body.style.overflow = ""; if (location.hash === "#juramento") history.replaceState(null, "", location.pathname + location.search); };
  const alternar = () => { zoom = !zoom; fondo.classList.toggle("zoom", zoom); bZoom.textContent = zoom ? "↙ Ver completa" : "🔍 Ampliar"; };
  img.addEventListener("click", alternar);
  const fondo = el("div", { class: "jur-fondo", role: "dialog", "aria-modal": "true", "aria-label": "Juramento de Lucha" },
    el("div", "jur-barra", el("b", null, "Juramento de Lucha"), bZoom,
      el("button", { class: "jur-b jur-fs", type: "button", onclick: () => fondo.requestFullscreen ? (document.fullscreenElement ? document.exitFullscreen() : fondo.requestFullscreen()) : null }, "⛶ Pantalla completa"),
      el("button", { class: "jur-b x", type: "button", "aria-label": "Cerrar", onclick: cerrar }, "✕")), lienzo);
  const tecla = e => { if (e.key === "Escape" && !document.fullscreenElement) cerrar(); };
  document.addEventListener("keydown", tecla); document.body.style.overflow = "hidden"; document.body.append(fondo);
}
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("[data-juramento]"); if (a) { e.preventDefault(); verJuramento(); } });
if (location.hash === "#juramento") setTimeout(verJuramento, 300);
function observarReveal() {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
  app.querySelectorAll(".reveal").forEach(n => io.observe(n));
}
function banner(img, eyebrow, titulo, texto) {
  return el("header", "banner", el("img", { src: "img/" + img + ".webp", alt: "" }),
    el("div", "wrap", el("p", "eyebrow", eyebrow), el("h1", null, titulo), el("p", null, texto)));
}

// ───────────────────────────────────────── INICIO
function inicio() {
  const nSel = B.sel.length, nTot = B.sel.length + B.dev.length + B.vf.length + B.citas.length + B.capciosas.length;
  const st = ls.get("temas", {});
  const hero = el("header", "hero",
    el("div", { class: "bg", style: "background-image:url(img/loto-iluminado.webp)" }),
    el("div", "wrap",
      el("p", "org", "Departamento de Estudio · Soka Gakkai Internacional de Panamá"),
      el("h1", { html: "Postura <em>de</em> Fe" }),
      el("p", "lema", "Las bases de la fe en el budismo de Nichiren Daishonin"),
      el("p", { class: "autor", html: "Una herramienta para refrescar, una y otra vez, los conceptos que son la base de nuestra práctica." }),
      el("div", "cta",
        el("a", { class: "btn oro", href: "#simulacro" }, "Comenzar la simulación"),
        el("a", { class: "btn claro", href: "#juegos" }, "Jugar y aprender")),
      el("div", "chips",
        el("div", "chip-stat", el("b", null, String(nTot)), el("span", null, "preguntas y retos")),
        el("div", "chip-stat", el("b", null, "7"), el("span", null, "temas del folleto")),
        el("div", "chip-stat", el("b", null, String(JUEGOS.length)), el("span", null, "juegos")),
        el("div", "chip-stat", el("b", null, "60"), el("span", null, "páginas consultables")))));

  const mods = [
    ["simulacro", "nichiren-escribiendo", "I", "Simulación", `${nSel} preguntas de selección y ${B.dev.length} de desarrollo. Cada respuesta muestra el fragmento y la página del folleto.`],
    ["juegos", "toda-alegria", "II", "Juegos", "Concurso en vivo para la reunión, relámpago, la Torre de los Tesoros, parejas, citas, cronología y preguntas capciosas."],
    ["senderos", "ikeda-escribiendo", "★", "Senderos de oro", "Las orientaciones de La nueva revolución humana (págs. 40-60): leer, comprender, analizar y aplicar, con tu diario de estudio."],
    ["dinamicas", "ikeda-mundial", "III", "Dinámicas", "Genera en segundos el plan de una reunión: lectura, diálogo, actividad y determinación."],
    ["folleto", "portada-oracion", "IV", "El folleto", "Hojea las 60 páginas, busca cualquier palabra y abre el PDF original."],
  ];
  const secMods = el("section", "sec", el("div", "wrap",
    el("div", "sec-head reveal", el("p", "eyebrow", "Cinco caminos de estudio"), el("h2", null, "¿Cómo quieres estudiar hoy?")),
    el("div", "mods", mods.map(([r, img, n, t, d], i) => el("a", { class: "mcard reveal", href: "#" + r, style: `transition-delay:${i * 80}ms` },
      el("img", { src: `img/${img}.webp`, alt: "", loading: "lazy" }),
      el("div", "in", el("span", "num", n), el("h3", null, t), el("p", null, d), el("span", "go", "Entrar →")))))));

  const secTemas = el("section", { class: "sec", style: "padding-top:0" }, el("div", "wrap",
    el("div", "sec-head reveal", el("p", "eyebrow", "Los temas del folleto"), el("h2", null, "Tu avance por tema"),
      el("p", "muted", "Toca un tema para practicarlo. La barra muestra tus aciertos en este dispositivo.")),
    el("div", "temas", Object.entries(B.temas).map(([t, x]) => {
      const s = st[t], pct = s && s.n ? Math.round(100 * s.ok / s.n) : 0;
      const n = B.sel.filter(q => q.t == t).length;
      return el("a", { class: "tcard reveal", "data-t": t, href: "#simulacro-" + t },
        el("span", "n", t), el("h3", null, x.nombre), el("p", null, x.desc),
        el("div", "meter", el("i", { style: `width:${pct}%` })),
        el("small", null, s && s.n ? `${pct}% de aciertos · ${s.n} respondidas` : `${n} preguntas por descubrir`));
    }))));

  const secMaestros = el("section", "sec maestros", el("div", "wrap grid",
    el("figure", "reveal", el("img", { src: "img/tres-maestros.webp", alt: "Los tres presidentes de la Soka Gakkai: Tsunesaburo Makiguchi, Josei Toda y Daisaku Ikeda", loading: "lazy" })),
    el("div", "reveal",
      el("p", "eyebrow", "Nuestros tres maestros"),
      el("h2", null, "La senda de maestro y discípulo"),
      el("blockquote", null, "«A través del diálogo del mentor y el discípulo, se concibió el término “creación de valores”.»",
        el("span", "src", "La nueva revolución humana, vol. 23 · pág. 52 del folleto")),
      el("div", "trio",
        el("div", null, el("b", null, "Makiguchi"), el("span", null, "«En una palabra, crear valor»")),
        el("div", null, el("b", null, "Toda"), el("span", null, "«Lo que cuenta son las acciones»")),
        el("div", null, el("b", null, "Ikeda"), el("span", null, "«Dígales que ha llegado la aurora»"))),
      el("div", { class: "cta" }, el("a", { class: "btn oro", href: "#simulacro-7" }, "Practicar este tema")))));

  const gal = [
    ["nichiren-rumbo-tatsunokuchi", "Nichiren Daishonin rumbo a Tatsunokuchi", "ancha"],
    ["nichiren-tatsunokuchi", "Tatsunokuchi, 12 de septiembre de 1271"],
    ["nichiren-escribiendo", "«He inscrito mi vida en tinta sumi»"],
    ["nichiren-sado", "El exilio en Sado", "ancha"],
    ["makiguchi-toda", "Los inicios de la Soka Gakkai"],
    ["toda-ikeda-acuarela", "Toda e Ikeda: mentor y discípulo"],
  ];
  const secGal = el("section", { class: "sec", style: "padding-bottom:24px" }, el("div", "wrap",
    el("div", "sec-head reveal", el("p", "eyebrow", "Galería"), el("h2", null, "Escenas que inspiran el estudio")),
    el("div", "galeria", gal.map(([img, cap, cls]) => el("figure", { class: "reveal " + (cls || "") },
      el("img", { src: `img/${img}.webp`, alt: cap, loading: "lazy" }), el("figcaption", null, cap))))));

  const cd = citaDelDia();
  const secCita = el("section", { class: "sec", style: "padding-top:24px" }, el("div", "wrap",
    el("div", "citadia reveal", el("img", { src: "img/sendero-bambu.webp", alt: "", loading: "lazy" }),
      el("p", "eyebrow", "Cita del día"), el("p", "q", "«" + cd.c + "»"),
      el("span", "src", cd.fuente + " · pág. " + cd.p),
      el("div", { class: "cta", style: "justify-content:center" },
        el("button", { class: "btn claro sm", onclick: () => abrirVisor({ paginas: rango(cd.p).map(pdfDe), hl: cd.hl || {}, titulo: "Cita del día" }) }, "Ver en el folleto")))));

  app.append(hero, secMods, secTemas, secMaestros, secGal, secCita, pie());
}
function citaDelDia() {
  const d = new Date(); const i = (d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % B.citas.length;
  return B.citas[i];
}
function pie() {
  return el("footer", "pie", el("div", "wrap",
    el("p", { html: "Basado únicamente en el folleto <b>«Postura de Fe»</b> del Departamento de Estudio de la SGI de Panamá." }),
    el("p", { html: "Contribución de <b>Paulino Bocanegra Quesada</b>, miembro de la SGIP y uno de los miles de sucesores de Daisaku Ikeda." }),
    el("p", null, "Desarrollado con Claude Opus")));
}

// ───────────────────────────────────────── SIMULACIÓN
function simulacro(temaInicial) {
  app.append(banner("nichiren-escribiendo", "Módulo I", "Simulación de preguntas",
    "Pon a prueba lo que sabes del folleto. Al revisar cada respuesta verás el fragmento que la respalda y podrás abrir la página completa."));
  const wrap = el("div", "wrap narrow panel"); app.append(wrap, pie());
  configurar(wrap, temaInicial);
}
function configurar(wrap, temaInicial) {
  const cfg = ls.get("cfg", { nSel: 20, nDev: 1, modo: "crono", min: 25, temas: Object.keys(B.temas) });
  if (temaInicial && B.temas[temaInicial]) cfg.temas = [String(temaInicial)];
  const card = el("section", "card");
  const temas = el("div", "tsel", Object.entries(B.temas).map(([t, x]) => {
    const n = B.sel.filter(q => q.t == t).length, nd = B.dev.filter(q => q.t == t).length;
    return el("label", { "data-t": t }, el("input", { type: "checkbox", value: t, checked: cfg.temas.includes(t) }),
      el("span", "n", t), el("span", null, x.nombre, el("small", null, `${n} de selección · ${nd} de desarrollo`)));
  }));
  const seg = (name, opts, val) => el("div", "seg", opts.map(([v, txt]) => el("label", null, el("input", { type: "radio", name, value: v, checked: String(val) === String(v) }), el("span", null, txt))));
  const nSel = seg("nsel", [[10, "10"], [20, "20"], [40, "40"], ["all", "Todas"]], cfg.nSel);
  const nDev = seg("ndev", [[0, "Ninguna"], [1, "1"], [2, "2"], [3, "3"]], cfg.nDev);
  const modo = seg("modo", [["libre", "Sin reloj"], ["crono", "Cronómetro"], ["limite", "Tiempo límite"]], cfg.modo);
  const minIn = el("input", { type: "number", min: 1, max: 300, value: cfg.min, "aria-label": "Minutos" });
  const limRow = el("div", "row", minIn, el("span", "hint", "minutos"));
  const msg = el("span", { class: "hint", role: "status" });
  const val = n => card.querySelector(`input[name=${n}]:checked`).value;
  const syncModo = () => { limRow.hidden = val("modo") !== "limite"; };
  card.addEventListener("change", syncModo);
  const todos = el("button", { class: "linkbtn", type: "button", onclick: () => { const cbs = temas.querySelectorAll("input"); const all = [...cbs].every(c => c.checked); cbs.forEach(c => c.checked = !all); } }, "Marcar o desmarcar todos");
  const start = el("button", { class: "btn oro", type: "button", onclick: () => {
    const ts = [...temas.querySelectorAll("input:checked")].map(c => c.value);
    if (!ts.length) { msg.textContent = "Elige al menos un tema."; return; }
    const c2 = { nSel: val("nsel"), nDev: Number(val("ndev")), modo: val("modo"), min: Number(minIn.value) || 25, temas: ts };
    ls.set("cfg", c2);
    let sel = shuffle(B.sel.filter(q => ts.includes(String(q.t))));
    if (c2.nSel !== "all") sel = sel.slice(0, Number(c2.nSel));
    const dev = shuffle(B.dev.filter(q => ts.includes(String(q.t)))).slice(0, c2.nDev);
    const preguntas = [...sel.map(q => ({ ...q, kind: "sel" })), ...dev.map(q => ({ ...q, kind: "dev" }))];
    if (!preguntas.length) { msg.textContent = "No hay preguntas con esa selección."; return; }
    examen(wrap, preguntas, c2);
  } }, "Comenzar examen");
  card.append(el("h2", null, "Prepara tu examen"),
    el("div", "field", el("b", null, "Temas"), todos, temas),
    el("div", "field", el("b", null, "Preguntas de selección"), el("span", "hint", "Una o varias respuestas correctas."), nSel),
    el("div", "field", el("b", null, "Preguntas de desarrollo"), el("span", "hint", "Escribes con tus palabras y se compara con los puntos clave del folleto."), nDev),
    el("div", "field", el("b", null, "Tiempo"), modo, limRow),
    el("div", "row", start, msg));
  wrap.replaceChildren(card); syncModo();
}
function examen(wrap, preguntas, cfg) {
  let i = 0, t0 = Date.now(), tick = null; const res = [];
  const card = el("section", "card");
  wrap.replaceChildren(card);
  const limite = cfg.modo === "limite" ? cfg.min * 60 : null;
  const timer = el("span", { class: "timer", role: "timer" });
  if (cfg.modo !== "libre") {
    const upd = () => {
      const s = (Date.now() - t0) / 1000;
      if (limite) { const r = limite - s; timer.textContent = "⏱ " + fmtTime(r); timer.classList.toggle("warn", r < 60); if (r <= 0) { clearInterval(tick); terminar(true); } }
      else timer.textContent = "⏱ " + fmtTime(s);
    };
    upd(); tick = setInterval(upd, 1000); onCleanup(() => clearInterval(tick));
  } else timer.hidden = true;
  function terminar(porTiempo) { clearInterval(tick); resultados(wrap, preguntas, res, cfg, (Date.now() - t0) / 1000, porTiempo); }
  function mostrar() {
    const q = preguntas[i];
    const bar = el("div", "progress", el("i", { style: `width:${100 * i / preguntas.length}%` }));
    const head = el("div", "qhead", el("span", "qnum", el("b", null, String(i + 1)), " de " + preguntas.length), timer,
      el("span", "muted", `${res.filter(r => r.ok === true).length} aciertos`));
    const tags = el("div", "row", el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)), q.kind === "dev" ? el("span", "tag", "Desarrollo") : null);
    const body = el("div", { style: "display:flex;flex-direction:column;gap:14px" });
    const acciones = el("div", "row");
    const fb = el("div", { class: "feedback", hidden: true, "aria-live": "polite" });
    const sig = el("button", { class: "btn", type: "button", hidden: true, onclick: () => { i++; i < preguntas.length ? mostrar() : terminar(false); } }, i + 1 < preguntas.length ? "Siguiente →" : "Ver resultado");
    const salir = el("button", { class: "btn linea sm", type: "button", onclick: () => terminar(false) }, "Terminar examen");
    card.replaceChildren(bar, head, tags, el("p", "qtext", q.q), body, acciones, fb, el("div", "row", sig));
    if (q.kind === "sel") preguntaSel(q, body, acciones, fb, sig, salir, r => res.push(r));
    else preguntaDev(q, body, acciones, fb, sig, salir, r => res.push(r));
    card.querySelector(".qtext").focus?.();
  }
  mostrar();
}
function preguntaSel(q, body, acciones, fb, sig, salir, done) {
  const multi = q.a.length > 1;
  const opciones = shuffle([...q.a.map(t => ({ t, ok: true })), ...q.d.map(t => ({ t, ok: false }))]);
  body.append(el("p", "instr", multi ? `Selecciona todas las correctas (${q.a.length}).` : "Selecciona una respuesta."));
  const marcadas = new Set();
  const comp = el("button", { class: "btn oro", type: "button", disabled: true }, "Comprobar");
  const opts = el("div", "opts", opciones.map((o, k) => {
    const b = el("button", { class: "opt", type: "button", "aria-pressed": "false" }, el("span", "box", LETRAS[k]), el("span", null, o.t));
    b.addEventListener("click", () => {
      if (!multi) { marcadas.clear(); opts.querySelectorAll(".opt").forEach(x => x.setAttribute("aria-pressed", "false")); }
      if (marcadas.has(k)) { marcadas.delete(k); b.setAttribute("aria-pressed", "false"); } else { marcadas.add(k); b.setAttribute("aria-pressed", "true"); }
      comp.disabled = marcadas.size === 0;
    });
    return b;
  }));
  body.append(opts);
  comp.addEventListener("click", () => {
    const ok = opciones.every((o, k) => o.ok === marcadas.has(k));
    opts.querySelectorAll(".opt").forEach((b, k) => {
      b.disabled = true; const o = opciones[k];
      if (o.ok && marcadas.has(k)) b.classList.add("ok"); else if (!o.ok && marcadas.has(k)) b.classList.add("bad"); else if (o.ok) b.classList.add("missed");
    });
    ok ? AUD.ok() : AUD.mal(); registrar(q.t, ok);
    fb.hidden = false;
    fb.append(el("div", "verdict " + (ok ? "ok" : "bad"), el("span", "ico", ok ? "✓" : "✗"), ok ? "¡Correcto!" : "No es correcto"),
      el("div", "ans", el("b", null, multi ? "Respuestas correctas" : "Respuesta correcta"), el("ul", null, q.a.map(a => el("li", null, a)))),
      bloqueCita(q), el("span", "refid", "ID " + q.ref));
    comp.remove(); salir.remove(); sig.hidden = false; sig.focus();
    done({ q, ok, tu: opciones.filter((o, k) => marcadas.has(k)).map(o => o.t) });
  });
  acciones.append(comp, salir);
}
function preguntaDev(q, body, acciones, fb, sig, salir, done) {
  const ta = el("textarea", { placeholder: "Escribe aquí tu respuesta con tus propias palabras…", "aria-label": "Tu respuesta" });
  body.append(el("p", "instr", "Responde con tus palabras. Luego compara con los puntos clave del folleto."), ta);
  const comp = el("button", { class: "btn oro", type: "button" }, "Comprobar");
  const st = el("span", { class: "hint", role: "status" });
  comp.addEventListener("click", async () => {
    const r = ta.value.trim();
    if (r.length < 15) { st.textContent = "Escribe un poco más (al menos una o dos frases)."; return; }
    comp.disabled = true; ta.disabled = true; st.textContent = "Evaluando tu respuesta…";
    let ev = null;
    try {
      const resp = await fetch("api/evaluar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: q.ref, respuesta: r }) });
      if (resp.ok) ev = await resp.json();
    } catch {}
    st.textContent = ""; comp.remove(); salir.remove(); fb.hidden = false;
    const keys = el("ul", "keys");
    if (ev) {
      const ok = ev.veredicto === "correcta" ? true : ev.veredicto === "parcial" ? "parcial" : false;
      q.claves.forEach((k, j) => keys.append(el("li", ev.logrados.includes(j) ? "hit" : "miss", k)));
      fb.append(veredicto(ok), el("p", null, ev.comentario), el("div", "ans", el("b", null, "Puntos clave"), keys), bloqueCita(q));
      ok === true ? AUD.ok() : AUD.mal(); registrar(q.t, ok === true);
      sig.hidden = false; done({ q, ok, tu: [r] });
    } else { // autoevaluación con los puntos clave
      q.claves.forEach(k => keys.append(el("li", null, el("label", null, el("input", { type: "checkbox" }), k))));
      const auto = el("div", "row");
      const elegir = ok => { auto.remove(); fb.prepend(veredicto(ok)); registrar(q.t, ok === true); ok === true ? AUD.ok() : AUD.mal(); sig.hidden = false; sig.focus(); done({ q, ok, tu: [r] }); };
      auto.append(el("button", { class: "btn sm", style: "background:var(--ok)", onclick: () => elegir(true) }, "Sí, correcta"),
        el("button", { class: "btn sm", style: "background:var(--warn)", onclick: () => elegir("parcial") }, "En parte"),
        el("button", { class: "btn sm", style: "background:var(--bad)", onclick: () => elegir(false) }, "No"));
      fb.append(el("p", "hint", "Marca los puntos clave que incluiste y califícate:"), el("div", "ans", el("b", null, "Puntos clave del folleto"), keys), bloqueCita(q), auto);
    }
  });
  acciones.append(comp, salir, st);
}
function veredicto(ok) {
  return ok === true ? el("div", "verdict ok", el("span", "ico", "✓"), "¡Correcta!")
    : ok === "parcial" ? el("div", "verdict partial", el("span", "ico", "◐"), "Parcialmente correcta")
    : el("div", "verdict bad", el("span", "ico", "✗"), "Incompleta o incorrecta");
}
function resultados(wrap, preguntas, res, cfg, segs, porTiempo) {
  const pts = res.reduce((s, r) => s + (r.ok === true ? 1 : r.ok === "parcial" ? .5 : 0), 0);
  const tot = preguntas.length; const pct = Math.round(100 * pts / tot);
  const medalla = pct >= 90 ? "¡Excelente! Un verdadero rugido de león" : pct >= 75 ? "¡Muy bien! Sigue avanzando" : pct >= 50 ? "Buen esfuerzo: repasa lo que falló" : "Cada repaso es una causa: ¡a intentarlo otra vez!";
  if (pct >= 75) { confeti(); AUD.fanfarria(); }
  const hist = ls.get("historial", []); hist.unshift({ f: Date.now(), pct, n: tot }); ls.set("historial", hist.slice(0, 30));
  const ring = el("div", { class: "ring", style: `--v:${pct};--rc:${pct >= 75 ? "var(--ok)" : pct >= 50 ? "var(--oro)" : "var(--loto)"}` }, el("div", null, pct + "%"));
  const porTema = {};
  res.forEach(r => { const x = porTema[r.q.t] ||= { ok: 0, n: 0 }; x.n++; x.ok += r.ok === true ? 1 : r.ok === "parcial" ? .5 : 0; });
  const falladas = res.filter(r => r.ok !== true);
  const card = el("section", "card",
    el("h2", null, porTiempo ? "Se acabó el tiempo" : "Resultado"),
    el("div", "score", ring, el("div", null, el("p", "medal", medalla),
      el("p", null, `${pts} de ${tot} puntos · ${res.length} respondidas`),
      cfg.modo !== "libre" ? el("p", "muted", "Tiempo: " + fmtTime(segs)) : null)),
    el("div", "bars", Object.entries(porTema).map(([t, x]) => el("div", { class: "bar", "data-t": t },
      el("span", null, temaNombre(t)), el("span", null, `${x.ok}/${x.n}`), el("div", "track", el("i", { style: `width:${100 * x.ok / x.n}%;background:var(--c)` }))))),
    falladas.length ? el("div", null, el("h3", { style: "margin-bottom:10px" }, "Para repasar"),
      el("ul", "review", falladas.map(r => el("li", null,
        el("span", "q", r.q.q),
        r.q.kind === "sel" ? el("span", "a", "✓ " + r.q.a.join(" · ")) : null,
        r.tu.length ? el("span", "tu", "Tu respuesta: " + r.tu.join(" · ").slice(0, 280)) : el("span", "tu", "Sin responder"),
        bloqueCita(r.q))))) : el("p", "medal", "¡Sin errores!"),
    el("div", "row no-print",
      falladas.length ? el("button", { class: "btn oro", onclick: () => examen(wrap, shuffle(falladas.map(r => r.q)), cfg) }, "Repasar las falladas") : null,
      el("button", { class: "btn linea", onclick: () => configurar(wrap) }, "Nuevo examen"),
      ART ? null : el("button", { class: "btn linea", onclick: () => print() }, "Imprimir o guardar PDF")));
  wrap.replaceChildren(card);
}

// ───────────────────────────────────────── JUEGOS
const JUEGOS = [
  { id: "concurso", ico: "🏆", cls: "g6", t: "Concurso en vivo", d: "Para la reunión: equipos, cuenta regresiva, puntos por rapidez, rachas, tabla y podio. Proyéctalo en pantalla.", f: concurso },
  { id: "pulsador", ico: "🏅", cls: "g12", img: "festival-deportivo", t: "Festival deportivo del estudio budista", d: "Equipos con moderador en pantalla grande: el que pulsa primero su botón rojo responde. Preguntas bonus y modo torneo.", f: pulsador },
  { id: "relampago", ico: "⚡", cls: "g1", t: "Relámpago", d: "Verdadero o falso contra el reloj. Las rachas multiplican tus puntos.", f: relampago },
  { id: "torre", ico: "🗼", cls: "g2", t: "Ascenso a la Torre de los Tesoros", d: "Doce pisos de preguntas, pisos seguros y dos comodines.", f: torre },
  { id: "citas", ico: "📜", cls: "g3", t: "Completa la cita", d: "Elige la palabra que falta en los pasajes del Gosho y de Sensei.", f: completa },
  { id: "parejas", ico: "🪷", cls: "g4", t: "Parejas del loto", d: "Juego de memoria: une cada concepto con su significado.", f: parejas },
  { id: "cronologia", ico: "⏳", cls: "g5", t: "Línea del tiempo", d: "Ordena los sucesos del folleto, de Ashoka al Año de la Victoria.", f: cronologia },
  { id: "capciosas", ico: "🪤", cls: "g7", t: "¿Seguro? Preguntas capciosas", d: "Preguntas con trampa: la opción equivocada suena muy bien. Apuesta si estás segurísimo… o cae en la trampa.", f: capciosas },
  { id: "numero", ico: "🎯", cls: "g8", t: "Diana de números", d: "Años, cantidades y plazos del folleto: desliza la flecha y apunta al número exacto. Cuanto más cerca, más puntos.", f: numero },
  { id: "palabra", ico: "✍️", cls: "g9", t: "Palabra justa", d: "Escribe tú la palabra que falta en la cita, letra por letra. Pide pistas si las necesitas.", f: palabra },
  { id: "supervivencia", ico: "🌸", cls: "g10", t: "Loto en pie", d: "Tres pétalos, una pregunta tras otra: cada error hace caer un pétalo. ¿Hasta dónde llegas?", f: supervivencia },
  { id: "cofres", ico: "💎", cls: "g11", t: "Cofres del tesoro", d: "Cada acierto te deja abrir un cofre: puntos extra, puntos dobles… o un cofre vacío.", f: cofres },
];
function juegos(sub) {
  const j = JUEGOS.find(x => x.id === sub);
  const bn = banner(j && j.img ? j.img : "toda-alegria", "Módulo II", j ? j.t : "Juegos interactivos", j ? j.d : "Aprende jugando, solo o en grupo. Cada respuesta te lleva al pasaje del folleto que la respalda.");
  if (j && j.img) bn.classList.add("b-" + j.img); app.append(bn);
  const wrap = el("div", "wrap panel"); app.append(wrap, pie());
  if (j) { const card = el("section", "card stage");
    const fs = card.requestFullscreen ? el("button", { class: "btn linea sm", type: "button", style: "margin-bottom:10px;background:#fff", onclick: () => document.fullscreenElement ? document.exitFullscreen() : card.requestFullscreen() }, "⛶ Pantalla completa") : null;
    wrap.append(el("div", "row no-print", el("a", { class: "btn linea sm", href: "#juegos", style: "margin-bottom:10px;background:#fff" }, "← Todos los juegos"),
      el("button", { class: "btn sm tuto-btn", type: "button", style: "margin-bottom:10px", onclick: () => comoSeJuega(j) }, "▶ ¿Cómo se juega?"), botonSonido(), fs,
      j.id !== "concurso" && j.id !== "pulsador" ? el("button", { class: "btn oro sm", type: "button", style: "margin-bottom:10px", onclick: () => configVivo(card, j) }, "📱 Jugar con PIN (celulares)") : null), card); j.f(card); return; }
  const m = ls.get("mejores", {});
  if (!ART) wrap.append(el("a", { class: "unirse-cta", href: "#unirse" }, el("span", "ico", "📱"), el("span", null, el("b", null, "¿Te dieron un PIN?"), " Únete al juego de la reunión desde tu celular"), el("span", "flecha", "→")));
  wrap.append(el("div", "games", JUEGOS.map(x => el("a", { class: "gcard " + x.cls, href: "#juegos-" + x.id, style: "text-decoration:none" + (x.img ? `;background-image:linear-gradient(180deg,rgba(26,32,80,.1) 0,rgba(26,32,80,.5) 40%,rgba(194,48,42,.93) 100%),url(img/${x.img}.webp);background-size:cover;background-position:center 18%` : "") },
    el("span", "ico", x.ico), m[x.id] != null ? el("span", "best", "Tu récord: " + m[x.id]) : null, el("h3", null, x.t), el("p", null, x.d), el("span", "pin-badge", x.id === "pulsador" ? "📱 Botón rojo en los celulares" : "📱 También con PIN")))));
}
function botonSonido() {
  const b = el("button", { class: "btn linea sm", style: "margin-bottom:10px;background:#fff", type: "button" });
  const upd = () => b.textContent = AUD.on() ? "🔊 Sonido activado" : "🔇 Sonido apagado";
  b.addEventListener("click", () => { AUD.toggle(); upd(); }); upd(); return b;
}
function selectorTema(onPick, conTodos = true) {
  return el("div", "tsel", [
    conTodos ? el("button", { class: "tcard", type: "button", onclick: () => onPick(null) }, el("span", "n", "★"), el("h3", null, "Todos los temas"), el("p", null, "Preguntas de todo el folleto")) : null,
    ...Object.entries(B.temas).map(([t, x]) => el("button", { class: "tcard", "data-t": t, type: "button", onclick: () => onPick(t) }, el("span", "n", t), el("h3", null, x.nombre)))]);
}
function finJuego(card, titulo, puntos, juego, extra, otraVez) {
  const record = mejor(juego, puntos);
  if (record || puntos > 0) { confeti(record ? 140 : 60); AUD.fanfarria(); }
  card.replaceChildren(el("h2", null, titulo),
    el("div", "score", el("div", { class: "ring", style: `--v:100;--rc:var(--oro)` }, el("div", null, String(puntos))),
      el("div", null, el("p", "medal", record ? "¡Nuevo récord personal!" : "Puntos obtenidos"), el("p", "muted", "Récord: " + ls.get("mejores", {})[juego]))),
    extra || "", el("div", "row", el("button", { class: "btn oro", onclick: otraVez }, "Jugar otra vez"), el("a", { class: "btn linea", href: "#juegos" }, "Otros juegos")));
}

// Puntaje por rapidez (como en los concursos en vivo): hasta 1000 por respuesta,
// baja linealmente hasta 500 al agotarse el tiempo; las rachas suman hasta +500.
const puntosRapidez = (seg, total) => Math.round(1000 * (1 - Math.min(seg, total) / total / 2));
const bonoRacha = r => Math.min(500, Math.max(0, r - 1) * 100);

// ── Relámpago V/F
function relampago(card) {
  const DUR = 60; let pts = 0, racha = 0, maxR = 0, t0, tick, k = 0; const errores = []; const lista = shuffle(B.vf);
  card.replaceChildren(el("h2", null, "Relámpago: verdadero o falso"), el("p", "muted", `Tienes ${DUR} segundos. Responde rápido: cuanto antes contestes, más puntos; cada acierto seguido sube tu racha.`),
    el("button", { class: "btn oro", onclick: go }, "¡Empezar!"));
  function go() {
    t0 = Date.now(); const tb = el("i", { style: "width:100%" }); const hud = el("div", "hud"); const vf = el("div", "vf-card"); let tq = Date.now();
    const bV = el("button", { class: "btn v", onclick: () => resp(true) }, "Verdadero"), bF = el("button", { class: "btn f", onclick: () => resp(false) }, "Falso");
    const zona = el("div", "vf-zona", vf);
    card.replaceChildren(el("div", "timebar", tb), hud, zona, el("div", "vf-btns", bV, bF), el("p", "hint", "Atajo: tecla V o F."));
    const tecla = e => { if (e.key === "v" || e.key === "V") resp(true); if (e.key === "f" || e.key === "F") resp(false); };
    document.addEventListener("keydown", tecla); onCleanup(() => document.removeEventListener("keydown", tecla));
    const pintarHud = () => hud.replaceChildren(el("span", "big", pts + " pts"), racha > 1 ? el("span", "combo", "🔥 Racha x" + racha) : el("span"), el("span", "big", fmtTime(DUR - (Date.now() - t0) / 1000)));
    const sigQ = () => { const q = lista[k++ % lista.length]; vf.textContent = q.s; vf.className = "vf-card"; void vf.offsetWidth; vf.classList.add("entra"); vf.q = q; tq = Date.now(); };
    function resp(v) {
      const q = vf.q; if (!q) return; const ok = q.v === v;
      let gana = 0;
      if (ok) { racha++; maxR = Math.max(maxR, racha); gana = Math.round(puntosRapidez((Date.now() - tq) / 1000, 10) / 10) + bonoRacha(racha) / 10; pts += gana; AUD.ok(); }
      else { racha = 0; errores.push(q); AUD.mal(); }
      vf.classList.add(ok ? "flash-ok" : "flash-bad", v ? "sale-v" : "sale-f"); vf.q = null; pintarHud();
      flotar(zona, ok ? "+" + Math.round(gana) : "✗", ok ? "#2E9E5B" : "#C2413A");
      if (ok && racha > 1) { const c = hud.querySelector(".combo"); if (c) c.classList.add("pop"); }
      if (!ok) { zona.classList.remove("temblor"); void zona.offsetWidth; zona.classList.add("temblor"); }
      setTimeout(sigQ, 380);
    }
    tick = setInterval(() => { const r = DUR - (Date.now() - t0) / 1000; tb.style.width = Math.max(0, 100 * r / DUR) + "%"; if (r <= 5 && r > 0) AUD.tic(); pintarHud(); if (r <= 0) fin(); }, 1000);
    onCleanup(() => clearInterval(tick)); sigQ(); pintarHud();
    function fin() {
      clearInterval(tick); document.removeEventListener("keydown", tecla);
      const extra = errores.length ? el("div", null, el("h3", { style: "margin:6px 0 10px" }, "Repasa estas afirmaciones"),
        el("ul", "review", errores.map(q => el("li", null, el("span", "q", q.s), el("span", q.v ? "a" : "tu", q.v ? "Era verdadera" : "Era falsa" + (q.x ? ": " + q.x : "")), bloqueCita(q))))) : el("p", "medal", "¡Sin errores!");
      finJuego(card, "¡Tiempo!", Math.round(pts), "relampago", el("div", null, el("p", null, `Mejor racha: ${maxR} 🔥`), extra), () => relampago(card));
    }
  }
}

// ── Ascenso a la Torre de los Tesoros
// Escena animada: una torre de 12 pisos que se estrecha hacia la cima y un peregrino que sube
// un piso por cada acierto; si falla, resbala hasta el último piso seguro.
const PEREGRINO = '<svg viewBox="0 0 40 64" aria-hidden="true"><ellipse cx="20" cy="61" rx="11" ry="2.6" fill="rgba(0,0,0,.28)"/>'
  + '<g class="pierna p1"><rect x="14" y="44" width="5" height="15" rx="2.5" fill="#3a2a1c"/></g><g class="pierna p2"><rect x="21" y="44" width="5" height="15" rx="2.5" fill="#3a2a1c"/></g>'
  + '<path d="M9 26c0-5 5-8 11-8s11 3 11 8l3 22H6z" fill="#E2A93B"/><path d="M20 18c6 0 11 3 11 8l3 22H20z" fill="#C98A12"/>'
  + '<path d="M12 22l9 13 8-13" fill="none" stroke="#B4492B" stroke-width="3" stroke-linecap="round"/>'
  + '<g class="brazo"><path d="M10 27l-5 11" stroke="#E7B98C" stroke-width="4" stroke-linecap="round"/></g><path d="M30 27l4 10" stroke="#E7B98C" stroke-width="4" stroke-linecap="round"/>'
  + '<circle cx="20" cy="11" r="8" fill="#E7B98C"/><path d="M12 10a8 8 0 0 1 16 0c-2-3-5-4-8-4s-6 1-8 4z" fill="#1C1A2B"/><circle cx="17" cy="12" r="1" fill="#1C1A2B"/><circle cx="23" cy="12" r="1" fill="#1C1A2B"/></svg>';
function escenaTorre(N, PTS) {
  const esc = el("div", { class: "escena", role: "img", "aria-label": "Torre de los Tesoros" });
  esc.append(el("div", "luna"), ...Array.from({ length: 18 }, () => { const e = el("i", "astro"); e.style.left = Math.random() * 100 + "%"; e.style.top = Math.random() * 45 + "%"; e.style.animationDelay = Math.random() * 3 + "s"; return e; }));
  const BASE = 7, ALTO = 82 / N; // en % de la escena
  const pisos = PTS.slice(0, N).map((p, i) => {
    const ancho = 92 - i * (44 / Math.max(1, N - 1));
    const d = el("div", { class: "nivel" + ((i === 3 || i === 7) ? " seguro" : ""), style: `bottom:${BASE + i * ALTO}%;height:${ALTO - .8}%;width:${ancho}%` },
      el("span", null, `${i + 1} · ${p.toLocaleString("es")}`));
    esc.append(d); return d;
  });
  const remate = el("div", { class: "remate", style: `bottom:${BASE + N * ALTO}%` }, el("span", "joya"), el("span", "rayos"));
  const suelo = el("div", "suelo");
  const caminante = el("div", { class: "caminante", html: PEREGRINO });
  esc.append(remate, suelo, caminante);
  const altura = n => n >= N ? BASE + N * ALTO + 2 : BASE + n * ALTO; // sobre el piso n (0 = suelo)
  function ir(n, modo) {
    caminante.classList.remove("sube", "cae", "salta");
    void caminante.offsetWidth;
    caminante.classList.add(modo || "sube");
    caminante.style.bottom = (n === 0 ? 1.5 : altura(n)) + "%";
    pisos.forEach((d, i) => { d.classList.toggle("hecho", i < n); d.classList.toggle("actual", i === n); });
    if (n >= N) { remate.classList.add("brilla"); esc.classList.add("cima"); }
  }
  caminante.style.bottom = "1.5%";
  pisos[0] && pisos[0].classList.add("actual");
  return { esc, ir };
}
function torre(card) {
  card.replaceChildren(el("h2", null, "Ascenso a la Torre de los Tesoros"),
    el("p", "muted", "Responde doce preguntas para llegar a la cima. Con cada acierto, el peregrino sube un piso. Los pisos 4 y 8 son seguros: si fallas, resbala hasta el último piso seguro. Tienes dos comodines."),
    el("h3", null, "Elige el tema"), selectorTema(go));
  function go(tema) {
    const pool = shuffle(B.sel.filter(q => q.a.length === 1 && (!tema || q.t == tema)));
    const N = Math.min(12, pool.length); let piso = 0, comod = { mitad: true, pista: true };
    const PTS = [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 100000];
    const T = escenaTorre(N, PTS);
    const zona = el("div", { style: "display:flex;flex-direction:column;gap:14px" });
    card.replaceChildren(el("div", "torre", T.esc, zona));
    function preguntar() {
      const q = pool[piso];
      const opciones = shuffle([{ t: q.a[0], ok: true }, ...shuffle(q.d).slice(0, 3).map(t => ({ t, ok: false }))]);
      const opts = el("div", "opts");
      const bMitad = el("button", { class: "btn linea sm", disabled: !comod.mitad, onclick: () => { comod.mitad = false; bMitad.disabled = true; let q2 = 0; opts.querySelectorAll(".opt").forEach((b, k) => { if (!opciones[k].ok && q2 < 2) { b.classList.add("gone"); q2++; } }); } }, "½ Mitad");
      const bPista = el("button", { class: "btn linea sm", disabled: !comod.pista, onclick: () => { comod.pista = false; bPista.disabled = true; abrirVisor({ paginas: rango(q.p).map(pdfDe), titulo: "Pista: la respuesta está en esta página", sinResaltar: true }); } }, "📖 Pista del folleto");
      opciones.forEach((o, k) => opts.append(el("button", { class: "opt", type: "button", onclick: () => elegir(k) }, el("span", "box", LETRAS[k]), el("span", null, o.t))));
      zona.replaceChildren(el("div", "hud", el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)), el("span", "big", "Piso " + (piso + 1) + " de " + N)), el("p", "qtext", q.q), opts, el("div", "comodines", bMitad, bPista));
      function elegir(k) {
        opts.querySelectorAll(".opt").forEach((b, j) => { b.disabled = true; if (opciones[j].ok) b.classList.add("ok"); else if (j === k) b.classList.add("bad"); });
        const ok = opciones[k].ok; registrar(q.t, ok);
        if (ok) {
          AUD.ok(); piso++; T.ir(piso, piso >= N ? "salta" : "sube"); flotar(T.esc, "+" + PTS[piso - 1].toLocaleString("es"));
          if (piso >= N) confeti(80);
          zona.append(bloqueCita(q), el("button", { class: "btn oro", onclick: () => piso >= N ? ganar() : preguntar() }, piso >= N ? "¡Llegaste a la cima! Ver resultado" : "Seguir al piso " + (piso + 1) + " ↑"));
        } else {
          AUD.mal(); const seguro = piso >= 8 ? 8 : piso >= 4 ? 4 : 0; const puntos = seguro ? PTS[seguro - 1] : 0;
          setTimeout(() => T.ir(seguro, "cae"), 350);
          zona.append(bloqueCita(q), el("button", { class: "btn", onclick: () => finJuego(card, "Fin del ascenso", puntos, "torre", el("p", null, `Llegaste al piso ${piso + 1}. Conservas el piso seguro ${seguro || "inicial"}.`), () => torre(card)) }, "Ver resultado"));
        }
      }
    }
    function ganar() { finJuego(card, "¡Llegaste a la cima de la Torre!", PTS[N - 1], "torre", el("p", null, "«Podemos hacer brillar la Torre de los Tesoros en nuestro interior» (pág. 6)."), () => torre(card)); }
    preguntar();
  }
}
// Texto que sube y se desvanece (puntos ganados)
function flotar(cont, texto, color) {
  const f = el("span", "flota", texto); if (color) f.style.color = color;
  cont.style.position = cont.style.position || "relative"; cont.append(f); setTimeout(() => f.remove(), 1400);
}

// Hace volar una copia del texto desde un botón hasta su destino (p. ej. el hueco de la cita).
function volar(desde, hasta, texto, listo) {
  const r1 = desde.getBoundingClientRect(), r2 = hasta.getBoundingClientRect();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !r1.width) { listo(); return; }
  const f = el("span", "vuela", texto); f.style.left = r1.left + "px"; f.style.top = r1.top + "px"; document.body.append(f);
  const dx = r2.left + r2.width / 2 - (r1.left + f.offsetWidth / 2), dy = r2.top - r1.top;
  requestAnimationFrame(() => { f.style.transform = `translate(${dx}px,${dy}px) scale(.9)`; f.style.opacity = ".2"; });
  setTimeout(() => { f.remove(); listo(); }, 520);
}

// ── Completa la cita
function completa(card) {
  const lista = shuffle(B.citas).slice(0, 10); let k = 0, pts = 0, aciertos = 0; const err = [];
  function ronda() {
    const q = lista[k];
    const partes = q.texto.split(/\[\[.+?\]\]/);
    const hueco = el("span", "hueco", "      ");
    const opciones = shuffle([q.palabra, ...q.d]);
    const pal = el("div", "palabras", opciones.map(w => el("button", { class: "opt", type: "button", onclick: e => elegir(w, e.currentTarget) }, el("span", null, w))));
    const bambu = el("div", { class: "bambu", "aria-label": `Bambú: ${aciertos} de ${lista.length} nudos` },
      Array.from({ length: lista.length }, (_, i) => el("span", "nudo" + (i < aciertos ? " crecido" : ""), i % 2 ? el("i", "hoja-b der") : el("i", "hoja-b izq"))));
    const ptsLbl = el("span", "big", pts + " pts");
    card.replaceChildren(el("div", "hud", el("span", "big", `${k + 1}/${lista.length}`), ptsLbl),
      el("div", "completa-zona", el("div", "cita-juego", "«" + partes[0], hueco, partes[1] + "»", el("span", "fuente", q.fuente)), bambu), pal);
    function elegir(w, b) {
      const ok = w === q.palabra; pal.querySelectorAll(".opt").forEach(x => { x.disabled = true; if (x.textContent === q.palabra) x.classList.add("ok"); });
      if (!ok) { b.classList.add("bad"); err.push(q); AUD.mal(); hueco.classList.add("temblor"); } else { pts += 100; aciertos++; AUD.ok(); }
      volar(b, hueco, w, () => {
        hueco.textContent = q.palabra; hueco.classList.add(ok ? "lleno" : "corregido");
        if (ok) { const n = bambu.children[aciertos - 1]; if (n) n.classList.add("crecido", "brota"); ptsLbl.textContent = pts + " pts"; flotar(hueco.parentNode, "+100"); }
      });
      registrar(q.t, ok);
      card.append(bloqueCita(q, "En el folleto"), el("button", { class: "btn oro", onclick: () => { k++; k < lista.length ? ronda() : finJuego(card, "¡Citas completadas!", pts, "citas", null, () => completa(card)); } }, k + 1 < lista.length ? "Siguiente cita →" : "Ver resultado"));
    }
  }
  ronda();
}

// Pequeña lluvia de pétalos de loto alrededor de un elemento.
function petalos(cont) {
  for (let i = 0; i < 8; i++) {
    const p = el("i", "petalo"); const a = (i / 8) * Math.PI * 2;
    p.style.setProperty("--dx", Math.cos(a) * 60 + "px"); p.style.setProperty("--dy", Math.sin(a) * 50 + "px"); p.style.setProperty("--r", (a * 57) + "deg");
    cont.append(p); setTimeout(() => p.remove(), 900);
  }
}

// ── Parejas (memoria)
function parejas(card) {
  card.replaceChildren(el("h2", null, "Parejas del loto"), el("p", "muted", "Voltea dos cartas: si el concepto y su significado coinciden, quedan descubiertas."),
    el("div", "tsel", B.parejas.map((s, i) => el("button", { class: "tcard", type: "button", "data-t": (i % 7) + 1, onclick: () => go(s) }, el("span", "n", String(s.pares.length)), el("h3", null, s.titulo), el("p", null, locTxt(s.p) + " del folleto")))));
  function go(set) {
    const cartas = shuffle(set.pares.flatMap(([a, b], i) => [{ id: i, txt: a, izq: true }, { id: i, txt: b, izq: false }]));
    let abiertas = [], hechas = 0, movs = 0; const t0 = Date.now(); let bloqueo = false;
    const info = el("div", "hud");
    const grid = el("div", "memo", cartas.map(c => {
      const b = el("button", { class: "mem", type: "button", "aria-label": "Carta oculta" },
        el("span", { class: "cara dorso", html: ICO.loto }), el("span", "cara frente" + (c.izq ? " izq" : ""), c.txt));
      b.addEventListener("click", () => {
        if (bloqueo || b.classList.contains("up")) return;
        b.classList.add("up"); b.setAttribute("aria-label", c.txt); abiertas.push([b, c]); AUD.tic();
        if (abiertas.length === 2) {
          movs++; const [[b1, c1], [b2, c2]] = abiertas;
          if (c1.id === c2.id && c1.izq !== c2.izq) { b1.classList.add("done"); b2.classList.add("done"); petalos(b1); petalos(b2); hechas++; abiertas = []; AUD.ok();
            if (hechas === set.pares.length) setTimeout(() => { const s = Math.round((Date.now() - t0) / 1000); const pts = Math.max(100, set.pares.length * 300 - movs * 20 - s * 2);
              finJuego(card, "¡Todas las parejas!", pts, "parejas", el("div", null, el("p", null, `${movs} movimientos · ${fmtTime(s)}`), el("figure", "cita", el("span", "lbl", "Repasa en el folleto · " + locTxt(set.p)), el("ul", null, set.pares.map(([a, b]) => el("li", null, el("b", null, a + ": "), b))))), () => parejas(card)); }, 600);
          } else { bloqueo = true; setTimeout(() => { b1.classList.add("no"); b2.classList.add("no"); }, 450);
            setTimeout(() => { b1.classList.remove("up", "no"); b2.classList.remove("up", "no"); abiertas = []; bloqueo = false; }, 1050); }
          info.replaceChildren(el("span", "big", `${hechas}/${set.pares.length}`), el("span", "muted", movs + " movimientos"));
        }
      });
      return b;
    }));
    info.replaceChildren(el("span", "big", `0/${set.pares.length}`), el("span", "muted", "0 movimientos"));
    card.replaceChildren(el("h3", null, set.titulo), info, grid);
  }
}

// ── Línea del tiempo
function cronologia(card) {
  const ev = shuffle(B.crono).slice(0, 6); const orden = [];
  const lista = el("ol", "crono");
  const comp = el("button", { class: "btn oro", disabled: true }, "Comprobar orden");
  const pintar = () => {
    lista.replaceChildren(...ev.map(e => {
      const pos = orden.indexOf(e);
      return el("li", null, el("button", { class: pos >= 0 ? "sel" : "", type: "button", onclick: () => { pos >= 0 ? orden.splice(pos, 1) : orden.push(e); pintar(); } },
        el("span", "ord", pos >= 0 ? String(pos + 1) : "·"), el("span", null, e.evento)));
    }));
    comp.disabled = orden.length !== ev.length;
  };
  comp.addEventListener("click", () => {
    const bien = ev.slice().sort((a, b) => a.orden - b.orden); let aciertos = 0;
    lista.classList.add("revelada");
    lista.replaceChildren(...orden.map((e, i) => { const ok = e === bien[i]; if (ok) aciertos++;
      return el("li", { style: `--i:${i}` }, el("button", { class: ok ? "ok" : "bad", type: "button", onclick: () => abrirVisor({ paginas: rango(e.p).map(pdfDe), titulo: e.fecha }) }, el("span", "ord", String(i + 1)), el("span", "fecha", e.fecha), el("span", null, e.evento))); }));
    aciertos === ev.length ? AUD.ok() : AUD.mal(); comp.remove();
    card.append(el("p", "medal", `${aciertos} de ${ev.length} en su lugar`),
      el("p", "hint", "Toca un suceso para ver la página del folleto que lo cuenta."),
      el("h3", null, "Orden correcto"), el("ol", null, bien.map(e => el("li", null, el("b", null, e.fecha + ": "), e.evento + " (pág. " + e.p + ")"))),
      el("div", "row", el("button", { class: "btn oro", onclick: () => { mejor("cronologia", aciertos * 100); cronologia(card); } }, "Otra ronda"), el("a", { class: "btn linea", href: "#juegos" }, "Otros juegos")));
    mejor("cronologia", aciertos * 100);
  });
  card.replaceChildren(el("h2", null, "Línea del tiempo"), el("p", "muted", "Toca los sucesos en el orden en que ocurrieron, del más antiguo al más reciente. Toca de nuevo para desmarcar."), lista, comp);
  pintar();
}

// ── ¿Seguro? Preguntas capciosas
// Cada pregunta tiene una opción «trampa» muy parecida a la correcta. Tras elegir, el jugador apuesta:
// «¡Segurísimo!» (+200 / −100) o «Creo que sí» (+100 / 0). Al fallar, la trampa se cierra sobre su opción.
function capciosas(card) {
  card.replaceChildren(el("h2", null, "¿Seguro? Preguntas capciosas"),
    el("p", "muted", "Cada pregunta esconde una trampa: una opción que suena correcta y hasta aparece en la misma página del folleto. Elige tu respuesta y luego apuesta: si estás segurísimo ganas el doble… pero si caes, pierdes puntos."),
    el("h3", null, "Elige un tema"), selectorTema(t => go(t)));
  function go(tema) {
    const base = B.capciosas.filter(q => !tema || q.t == tema);
    const lista = shuffle(base).slice(0, Math.min(10, base.length)); let k = 0, pts = 0, esquivadas = 0; const err = [];
    function ronda() {
      const q = lista[k];
      const opciones = shuffle([{ t: q.a, ok: true }, ...q.d.map(t => ({ t, ok: false }))]);
      const ptsLbl = el("span", "big", pts + " pts");
      const lupa = el("div", { class: "lupa", "aria-hidden": "true" }, "🔍");
      let elegida = -1;
      const apuesta = el("div", "apuesta oculto",
        el("b", null, "¿Seguro?"),
        el("button", { class: "btn oro", type: "button", onclick: () => revelar(true) }, "🔒 ¡Segurísimo! (+200 / −100)"),
        el("button", { class: "btn linea", type: "button", onclick: () => revelar(false) }, "🤔 Creo que sí (+100 / 0)"));
      const opts = el("div", "opts", opciones.map((o, j) => el("button", { class: "opt", type: "button", "aria-pressed": "false", onclick: e => {
        elegida = j; opts.querySelectorAll(".opt").forEach(x => x.setAttribute("aria-pressed", "false")); e.currentTarget.setAttribute("aria-pressed", "true");
        apuesta.classList.remove("oculto"); AUD.tic(); } }, el("span", "box", LETRAS[j]), el("span", null, o.t))));
      card.replaceChildren(el("div", "hud", el("span", "big", `${k + 1}/${lista.length}`), el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)), ptsLbl),
        el("div", "capc-q", lupa, el("p", "qtext", q.q)), opts, apuesta);
      function revelar(seguro) {
        const ok = opciones[elegida].ok; const gana = ok ? (seguro ? 200 : 100) : (seguro ? -100 : 0);
        pts += gana; ptsLbl.textContent = pts + " pts"; registrar(q.t, ok); apuesta.remove();
        const botones = [...opts.querySelectorAll(".opt")];
        botones.forEach((b, j) => { b.disabled = true; if (opciones[j].ok) b.classList.add(j === elegida ? "ok" : "missed"); });
        const mia = botones[elegida];
        if (ok) { esquivadas++; AUD.ok(); mia.append(el("span", "escudo", "🛡️")); flotar(mia, (gana > 0 ? "+" : "") + gana, "#2E9E5B"); }
        else { err.push(q); AUD.mal(); mia.classList.add("bad", "atrapada"); mia.append(el("span", "cepo", "🪤")); if (gana) flotar(mia, String(gana), "#C2413A"); }
        lupa.classList.add(ok ? "feliz" : "triste");
        card.append(el("div", "verdict " + (ok ? "ok" : "bad"), el("span", "ico", ok ? "✓" : "✗"), ok ? (seguro ? "¡Esquivaste la trampa con total seguridad!" : "¡Bien! Esquivaste la trampa.") : "¡Caíste en la trampa!"),
          el("div", "trampa", el("b", null, "🪤 La trampa"), el("p", null, q.trampa)), bloqueCita(q),
          el("button", { class: "btn oro", onclick: () => { k++; k < lista.length ? ronda() : fin(); } }, k + 1 < lista.length ? "Siguiente pregunta →" : "Ver resultado"));
      }
    }
    function fin() {
      const extra = el("div", null, el("p", "medal", `Esquivaste ${esquivadas} de ${lista.length} trampas`),
        err.length ? el("div", null, el("h3", { style: "margin:6px 0 10px" }, "Las trampas en las que caíste"),
          el("ul", "review", err.map(q => el("li", null, el("span", "q", q.q), el("span", "a", "Respuesta: " + q.a), el("span", "hint", "🪤 " + q.trampa), bloqueCita(q))))) : el("p", null, "¡Ninguna trampa pudo contigo! 🛡️"));
      finJuego(card, "¡Fin de las preguntas capciosas!", Math.max(0, pts), "capciosas", extra, () => capciosas(card));
    }
    ronda();
  }
}

// ── Diana de números
// Años, cantidades y plazos del folleto. El jugador desliza la flecha hasta el número que cree correcto
// y la lanza: si cae dentro del margen, 1000 puntos; si no, menos cuanto más lejos.
const FLECHA = '<svg viewBox="0 0 24 60" aria-hidden="true"><path d="M12 2v44" stroke="#5a3a1a" stroke-width="3" stroke-linecap="round"/>'
  + '<path d="M5 2l7 8 7-8M5 9l7 8 7-8" fill="none" stroke="#D24F76" stroke-width="3" stroke-linejoin="round"/><path d="M12 58l-6-12h12z" fill="#2A3380"/></svg>';
const fmtN = v => Math.abs(v) >= 10000 ? v.toLocaleString("es") : String(v);
const puntosNum = (v, q) => { const err = Math.abs(v - q.valor); return err <= q.tol ? 1000 : Math.round(700 * Math.max(0, 1 - err / Math.max(1, (q.max - q.min) / 4))); };
function reglaNum(q) {
  const pct = v => Math.max(0, Math.min(100, 100 * (v - q.min) / (q.max - q.min)));
  const regla = el("div", "regla", el("span", "barra-r"),
    [0, 25, 50, 75, 100].map(x => el("i", { class: "marca-r", style: `left:${x}%` }, el("span", null, fmtN(Math.round((q.min + (q.max - q.min) * x / 100) / (q.paso || 1)) * (q.paso || 1))))));
  return { regla, pct, blanco(conTol = true) {
    const b = el("span", { class: "blanco", style: `left:${pct(q.valor)}%` }, el("b", null, fmtN(q.valor) + (q.unidad ? " " + q.unidad : "")));
    if (conTol && q.tol) regla.append(el("span", { class: "margen", style: `left:${pct(q.valor - q.tol)}%;width:${pct(q.valor + q.tol) - pct(q.valor - q.tol)}%` }));
    regla.append(b); return b; } };
}
function numero(card) {
  card.replaceChildren(el("h2", null, "Diana de números"),
    el("p", "muted", "Años, cantidades y plazos que aparecen en el folleto. Desliza la flecha hasta el número que creas correcto y lánzala: si das en el blanco ganas 1000 puntos; cuanto más lejos caiga, menos puntos."),
    el("h3", null, "Elige el tema"), selectorTema(go));
  function go(tema) {
    let base = B.numeros.filter(q => !tema || q.t == tema);
    if (base.length < 3) { toast("Ese tema tiene pocas preguntas de números: jugamos con todo el folleto"); base = B.numeros; }
    const lista = shuffle(base).slice(0, 8); let k = 0, pts = 0, blancos = 0; const err = [];
    function ronda() {
      const q = lista[k], paso = q.paso || 1;
      const mid = Math.round((q.min + q.max) / 2 / paso) * paso;
      const R = reglaNum(q);
      const flecha = el("div", { class: "flecha", html: FLECHA, style: `left:${R.pct(mid)}%` });
      R.regla.append(flecha);
      const rng = el("input", { type: "range", min: q.min, max: q.max, step: paso, value: mid, "aria-label": "Tu respuesta" });
      const num = el("input", { type: "number", min: q.min, max: q.max, step: paso, value: mid, class: "num-in", "aria-label": "Tu respuesta en número" });
      const mover = v => { flecha.style.left = R.pct(v) + "%"; };
      rng.addEventListener("input", () => { num.value = rng.value; mover(+rng.value); });
      num.addEventListener("input", () => { const v = Number(num.value); if (Number.isFinite(v)) { rng.value = v; mover(Math.max(q.min, Math.min(q.max, v))); } });
      const ptsLbl = el("span", "big", pts + " pts");
      const bLanzar = el("button", { class: "btn oro", type: "button" }, "🎯 Lanzar la flecha");
      card.replaceChildren(el("div", "hud", el("span", "big", `${k + 1}/${lista.length}`), el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)), ptsLbl),
        el("p", "qtext", q.q), el("div", "diana", R.regla), el("div", "num-ctrl", rng, el("span", null, num, q.unidad ? el("span", "muted", " " + q.unidad) : "")), bLanzar);
      bLanzar.addEventListener("click", () => {
        let v = Number(num.value); if (!Number.isFinite(v)) v = mid; v = Math.max(q.min, Math.min(q.max, v)); mover(v);
        rng.disabled = num.disabled = bLanzar.disabled = true;
        const errv = Math.abs(v - q.valor), ok = errv <= q.tol, gana = puntosNum(v, q);
        flecha.classList.add("lanzada"); AUD.tic();
        setTimeout(() => {
          R.blanco(); pts += gana; ptsLbl.textContent = pts + " pts"; registrar(q.t, ok);
          if (ok) { blancos++; AUD.ok(); flecha.classList.add("acierta"); confeti(30); } else { err.push(q); gana ? AUD.tic() : AUD.mal(); }
          flotar(R.regla, "+" + gana, ok ? "#2E9E5B" : gana ? "#C98A12" : "#C2413A");
          bLanzar.remove();
          card.append(el("div", "verdict " + (ok ? "ok" : "bad"), el("span", "ico", ok ? "🎯" : "↔"),
            ok ? (errv === 0 ? "¡Justo en el centro!" : "¡En el blanco!") : `Era ${fmtN(q.valor)}${q.unidad ? " " + q.unidad : ""}: te desviaste por ${fmtN(errv)}.`),
            bloqueCita(q), el("button", { class: "btn oro", onclick: () => { k++; k < lista.length ? ronda() : fin(); } }, k + 1 < lista.length ? "Siguiente →" : "Ver resultado"));
        }, 650);
      });
    }
    function fin() {
      finJuego(card, "¡Fin de la diana!", pts, "numero", el("div", null, el("p", "medal", `${blancos} de ${lista.length} en el blanco`),
        err.length ? el("ul", "review", err.map(q => el("li", null, el("span", "q", q.q), el("span", "a", "Respuesta: " + fmtN(q.valor) + (q.unidad ? " " + q.unidad : "")), bloqueCita(q)))) : ""), () => numero(card));
    }
    ronda();
  }
}

// ── Palabra justa
// La palabra que falta en la cita se escribe (no se elige). Cada letra es una ficha que se voltea;
// las pistas descubren letras a cambio de puntos. Dos intentos por cita.
const normTxt = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ñ]/g, "");
function palabra(card) {
  card.replaceChildren(el("h2", null, "Palabra justa"),
    el("p", "muted", "Escribe la palabra que falta en cada pasaje del Gosho y de Sensei. No importan las tildes ni las mayúsculas. Tienes dos intentos y puedes pedir letras de pista (cada una resta 50 puntos)."),
    el("h3", null, "Elige el tema"), selectorTema(go));
  function go(tema) {
    let base = B.citas.filter(q => !tema || q.t == tema);
    if (base.length < 3) { toast("Ese tema tiene pocas citas: jugamos con todo el folleto"); base = B.citas; }
    const lista = shuffle(base).slice(0, 8); let k = 0, pts = 0, aciertos = 0; const err = [];
    function ronda() {
      const q = lista[k]; const partes = q.texto.split(/\[\[.+?\]\]/);
      let intentos = 2, pistas = 0, hecho = false;
      const letras = [...q.palabra];
      const fichas = letras.map(ch => /[\p{L}\p{N}]/u.test(ch) ? el("span", "ficha-l", el("i", "dorso-l"), el("i", "cara-l", ch)) : el("span", "ficha-sep", ch));
      const zonaF = el("span", "fichas", fichas);
      const inp = el("input", { type: "text", class: "palabra-in", autocomplete: "off", autocapitalize: "off", spellcheck: "false", maxlength: 40, placeholder: `${letras.length} letras`, "aria-label": "La palabra que falta" });
      const bOk = el("button", { class: "btn oro", type: "submit" }, "Comprobar");
      const bPista = el("button", { class: "btn linea", type: "button" }, "💡 Una letra (−50)");
      const info = el("p", "hint", "Dos intentos.");
      const ptsLbl = el("span", "big", pts + " pts");
      const form = el("form", "palabra-form", inp, bOk, bPista);
      card.replaceChildren(el("div", "hud", el("span", "big", `${k + 1}/${lista.length}`), el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)), ptsLbl),
        el("div", "cita-juego palabra-cita", "«" + partes[0], zonaF, partes[1] + "»", el("span", "fuente", q.fuente)), form, info);
      setTimeout(() => inp.focus(), 50);
      const ocultas = () => fichas.filter(f => f.classList.contains("ficha-l") && !f.classList.contains("vista"));
      bPista.addEventListener("click", () => {
        const o = ocultas(); if (!o.length || hecho) return;
        o[0].classList.add("vista", "pista"); pistas++; AUD.tic();
        if (ocultas().length === 0) terminar(false);
      });
      form.addEventListener("submit", ev => {
        ev.preventDefault(); if (hecho) return;
        const v = normTxt(inp.value); if (!v) { inp.focus(); return; }
        if (v === normTxt(q.palabra)) return terminar(true);
        intentos--; AUD.mal(); zonaF.classList.remove("temblor"); void zonaF.offsetWidth; zonaF.classList.add("temblor");
        if (intentos <= 0) return terminar(false);
        info.textContent = "Casi… te queda un intento."; inp.select();
      });
      function terminar(ok) {
        hecho = true; inp.disabled = bOk.disabled = bPista.disabled = true; registrar(q.t, ok);
        const gana = ok ? Math.max(50, (intentos === 2 ? 200 : 100) - 50 * pistas) : 0;
        ocultas().forEach((f, i) => setTimeout(() => f.classList.add("vista", ok ? "bien" : "corregida"), i * 90));
        if (ok) { aciertos++; pts += gana; ptsLbl.textContent = pts + " pts"; AUD.ok(); setTimeout(() => flotar(zonaF, "+" + gana), 300); } else err.push(q);
        info.remove(); form.remove();
        card.append(el("div", "verdict " + (ok ? "ok" : "bad"), el("span", "ico", ok ? "✓" : "✗"), ok ? "¡Palabra justa!" : "La palabra era «" + q.palabra + "»."),
          bloqueCita(q, "En el folleto"), el("button", { class: "btn oro", onclick: () => { k++; k < lista.length ? ronda() : fin(); } }, k + 1 < lista.length ? "Siguiente cita →" : "Ver resultado"));
      }
    }
    function fin() {
      finJuego(card, "¡Fin de Palabra justa!", pts, "palabra", el("div", null, el("p", "medal", `${aciertos} de ${lista.length} palabras`),
        err.length ? el("ul", "review", err.map(q => el("li", null, el("span", "q", q.texto.replace(/\[\[(.+?)\]\]/, "«$1»")), el("span", "hint", q.fuente)))) : ""), () => palabra(card));
    }
    ronda();
  }
}

// ── Loto en pie (supervivencia)
// Tres pétalos son tres vidas. Preguntas de opción y de verdadero o falso, 15 segundos cada una:
// cada error o tiempo agotado hace caer un pétalo. Gana quien llegue más lejos.
const LOTO_VIDAS = '<svg viewBox="0 0 120 96" aria-hidden="true"><ellipse cx="60" cy="88" rx="44" ry="6" fill="#0F7C78" opacity=".35"/>'
  + '<path d="M60 84C34 84 12 74 8 62c24-3 42 7 52 22z" fill="#8C2A60"/><path d="M60 84c26 0 48-10 52-22-24-3-42 7-52 22z" fill="#8C2A60"/>'
  + '<path class="pv pv1" d="M60 82C36 74 22 50 26 26c18 8 32 30 34 56z" fill="#E0789A"/>'
  + '<path class="pv pv3" d="M60 82c24-8 38-32 34-56-18 8-32 30-34 56z" fill="#E0789A"/>'
  + '<path class="pv pv2" d="M60 82C46 62 46 30 60 8c14 22 14 54 0 74z" fill="#F29AB6"/><circle cx="60" cy="80" r="5" fill="#F4C95D"/></svg>';
function supervivencia(card) {
  card.replaceChildren(el("h2", null, "Loto en pie"),
    el("p", "muted", "Tu loto tiene tres pétalos. Responde preguntas de opción y de verdadero o falso, con 15 segundos cada una: cada error o tiempo agotado hace caer un pétalo. ¿Hasta dónde puedes llegar con el loto en pie?"),
    el("h3", null, "Elige el tema"), selectorTema(go));
  function go(tema) {
    const SEG = 15, MAX = 25;
    const sel = B.sel.filter(q => q.a.length === 1 && q.d.length >= 3 && (!tema || q.t == tema)).map(q => ({ q, vf: false }));
    const vf = B.vf.filter(q => !tema || q.t == tema).map(q => ({ q, vf: true }));
    const pool = shuffle([...shuffle(sel).slice(0, 18), ...shuffle(vf).slice(0, 10)]).slice(0, MAX);
    let vidas = 3, k = 0, pts = 0, aciertos = 0, racha = 0, tick = null; const err = [];
    const loto = el("div", { class: "loto-vidas", html: LOTO_VIDAS, role: "img", "aria-label": "3 pétalos" });
    const quitarPetalo = () => { const p = loto.querySelector("." + ["pv1", "pv3", "pv2"][Math.max(0, 2 - vidas)]); if (p) p.classList.add("cae"); loto.setAttribute("aria-label", vidas + " pétalos"); };
    function ronda() {
      const { q, vf: esVF } = pool[k];
      const opciones = esVF ? [{ t: "Verdadero", ok: q.v }, { t: "Falso", ok: !q.v }] : shuffle([{ t: q.a[0], ok: true }, ...shuffle(q.d).slice(0, 3).map(t => ({ t, ok: false }))]);
      const tb = el("i", { style: "width:100%" }); const ptsLbl = el("span", "big", pts + " pts");
      const opts = el("div", "opts" + (esVF ? " vf2" : ""), opciones.map((o, j) => el("button", { class: "opt", type: "button", onclick: () => responder(j) },
        el("span", "box", esVF ? (j ? "F" : "V") : LETRAS[j]), el("span", null, o.t))));
      card.replaceChildren(el("div", "timebar", tb), el("div", "hud", el("span", "big", "Pregunta " + (k + 1)), el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)), ptsLbl),
        el("div", "loto-zona", loto, el("div", null, el("p", "qtext", esVF ? q.s : q.q), opts)));
      const t0 = Date.now(); let hecho = false;
      tick = setInterval(() => { const r = SEG - (Date.now() - t0) / 1000; tb.style.width = Math.max(0, 100 * r / SEG) + "%"; if (r <= 4 && r > 0) AUD.tic(); if (r <= 0) responder(-1); }, 200);
      onCleanup(() => clearInterval(tick));
      function responder(j) {
        if (hecho) return; hecho = true; clearInterval(tick);
        const ok = j >= 0 && opciones[j].ok; registrar(q.t, ok);
        opts.querySelectorAll(".opt").forEach((b, i) => { b.disabled = true; if (opciones[i].ok) b.classList.add("ok"); else if (i === j) b.classList.add("bad"); });
        if (ok) { aciertos++; racha++; const gana = 100 + Math.round(puntosRapidez((Date.now() - t0) / 1000, SEG) / 10) + bonoRacha(racha) / 5; pts += gana; ptsLbl.textContent = pts + " pts"; AUD.ok(); loto.classList.remove("brilla"); void loto.offsetWidth; loto.classList.add("brilla"); flotar(loto, "+" + gana, "#2E9E5B"); }
        else { racha = 0; vidas--; err.push(pool[k]); AUD.mal(); quitarPetalo(); loto.classList.remove("temblor"); void loto.offsetWidth; loto.classList.add("temblor"); }
        const sigue = vidas > 0 && k + 1 < pool.length;
        card.append(el("div", "verdict " + (ok ? "ok" : "bad"), el("span", "ico", ok ? "✓" : "🥀"),
          ok ? (racha > 2 ? `¡Correcto! Racha de ${racha} 🔥` : "¡Correcto!") : (j < 0 ? "¡Se acabó el tiempo! " : "Cayó un pétalo. ") + (vidas > 0 ? `Te quedan ${vidas}.` : "El loto se quedó sin pétalos.")),
          esVF && q.x && !ok ? el("p", "hint", q.x) : "", bloqueCita(q),
          el("button", { class: "btn oro", onclick: () => { if (sigue) { k++; ronda(); } else fin(); } }, sigue ? "Siguiente →" : "Ver resultado"));
      }
    }
    function fin() {
      const enPie = vidas > 0; if (enPie) pts += 300 * vidas;
      finJuego(card, enPie ? "¡Tu loto siguió en pie!" : "El loto perdió sus pétalos", pts, "supervivencia",
        el("div", null, el("p", "medal", `${aciertos} aciertos en ${k + 1} preguntas` + (enPie ? ` · +${300 * vidas} por los pétalos que quedaron` : "")),
          err.length ? el("div", null, el("h3", { style: "margin:6px 0 10px" }, "Para repasar"), el("ul", "review", err.map(({ q, vf }) => el("li", null, el("span", "q", vf ? q.s : q.q),
            el("span", "a", vf ? (q.v ? "Era verdadera" : "Era falsa") : "Respuesta: " + q.a[0]), bloqueCita(q))))) : ""), () => supervivencia(card));
    }
    if (!pool.length) { toast("No hay preguntas para ese tema"); return; }
    ronda();
  }
}

// ── Cofres del tesoro
// Cada acierto deja abrir uno de tres cofres cerrados: +100, +250, +500, puntos dobles… o un cofre vacío.
const PREMIOS = [{ t: "+100", f: p => p + 100 }, { t: "+250", f: p => p + 250 }, { t: "+500", f: p => p + 500 }, { t: "×2", f: p => p + Math.min(p, 1000) }, { t: "Vacío", f: p => p }];
function cofresElige(abrir) { // abrir(i) → { mio, otros: [textos] | null }
  const caja = el("div", "cofres");
  const bs = [0, 1, 2].map(i => el("button", { class: "cofre", type: "button", "aria-label": "Cofre " + (i + 1), style: `animation-delay:${i * 120}ms` },
    el("span", "caja"), el("span", "tapa"), el("span", "premio")));
  bs.forEach((b, i) => b.addEventListener("click", () => {
    if (caja.classList.contains("elegido")) return; caja.classList.add("elegido"); bs.forEach(x => x.disabled = true);
    b.classList.add("agita"); AUD.tic();
    setTimeout(() => {
      const r = abrir(i);
      bs.forEach((x, j) => { const t = j === i ? r.mio : r.otros && r.otros[j]; if (t == null) return; x.querySelector(".premio").textContent = t; x.classList.add("abierto"); if (j !== i) x.classList.add("otro"); });
      petalos(b);
    }, 550);
  }));
  caja.append(...bs); return caja;
}
function cofres(card) {
  card.replaceChildren(el("h2", null, "Cofres del tesoro"),
    el("p", "muted", "Cada respuesta correcta suma 100 puntos y te deja abrir uno de tres cofres. Pueden traer +100, +250, +500, duplicar tus puntos (hasta +1000)… o estar vacíos. ¡La suerte acompaña al que estudia!"),
    el("h3", null, "Elige el tema"), selectorTema(go));
  function go(tema) {
    const lista = shuffle(B.sel.filter(q => q.a.length === 1 && q.d.length >= 3 && (!tema || q.t == tema))).slice(0, 10);
    let k = 0, pts = 0, aciertos = 0, abiertos = 0; const err = [];
    function ronda() {
      const q = lista[k];
      const opciones = shuffle([{ t: q.a[0], ok: true }, ...shuffle(q.d).slice(0, 3).map(t => ({ t, ok: false }))]);
      const ptsLbl = el("span", "big", pts + " pts");
      const opts = el("div", "opts", opciones.map((o, j) => el("button", { class: "opt", type: "button", onclick: () => elegir(j) }, el("span", "box", LETRAS[j]), el("span", null, o.t))));
      card.replaceChildren(el("div", "hud", el("span", "big", `${k + 1}/${lista.length}`), el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)), el("span", "muted", "💎 " + abiertos), ptsLbl),
        el("p", "qtext", q.q), opts);
      function elegir(j) {
        const ok = opciones[j].ok; registrar(q.t, ok);
        opts.querySelectorAll(".opt").forEach((b, i) => { b.disabled = true; if (opciones[i].ok) b.classList.add("ok"); else if (i === j) b.classList.add("bad"); });
        const sig = el("button", { class: "btn oro", onclick: () => { k++; k < lista.length ? ronda() : fin(); } }, k + 1 < lista.length ? "Siguiente →" : "Ver resultado");
        if (ok) {
          aciertos++; pts += 100; ptsLbl.textContent = pts + " pts"; AUD.ok();
          const sale = shuffle(PREMIOS).slice(0, 3); sig.hidden = true;
          const aviso = el("p", { class: "medal", style: "text-align:center" }, "¡Correcto! Elige un cofre");
          card.append(aviso, cofresElige(i => {
            const antes = pts; pts = sale[i].f(pts); abiertos++; ptsLbl.textContent = pts + " pts";
            aviso.textContent = pts > antes ? (sale[i].t === "×2" ? `¡Puntos dobles! (+${pts - antes})` : `¡Ganaste ${sale[i].t}!`) : "Cofre vacío… ¡a la próxima!";
            pts > antes ? AUD.fanfarria() : AUD.mal(); if (pts > antes) confeti(30);
            sig.hidden = false; return { mio: sale[i].t, otros: sale.map(x => x.t) };
          }), bloqueCita(q), sig);
        } else { err.push(q); AUD.mal(); card.append(el("div", "verdict bad", el("span", "ico", "✗"), "Sin cofre esta vez."), bloqueCita(q), sig); }
      }
    }
    function fin() {
      finJuego(card, "¡Fin de la búsqueda del tesoro!", pts, "cofres", el("div", null, el("p", "medal", `${aciertos} de ${lista.length} correctas · ${abiertos} cofres abiertos`),
        err.length ? el("ul", "review", err.map(q => el("li", null, el("span", "q", q.q), el("span", "a", "Respuesta: " + q.a[0]), bloqueCita(q)))) : ""), () => cofres(card));
    }
    if (!lista.length) { toast("No hay preguntas para ese tema"); return; }
    ronda();
  }
}

// ── Botón rojo: duelo de equipos con moderador (pantalla grande + celulares)
// El moderador lee la pregunta en voz alta y abre los pulsadores; el primer equipo que pulsa su botón
// rojo (en el celular, en la pantalla o con las teclas 1-8) gana el turno de responder. El moderador marca
// si la respuesta es correcta (suma) o no (resta, y los demás equipos pueden rebotar). Hay preguntas bonus.
// Modo torneo: llaves de eliminación entre equipos hasta que queda un campeón.
const EQ_COL = ["#D24F76", "#2A3380", "#C98A12", "#0F7C78", "#6D3FA3", "#B4492B", "#2F7A4C", "#1A2050"];
const EQ_NOM = ["Loto", "Bambú", "León", "Aurora", "Sol", "Luna", "Estrella", "Montaña"];
const PTS_P = { bien: 100, mal: -50, bienB: 300, malB: -100 };
const nombreRonda = (r, total) => r === total - 1 ? "Final" : r === total - 2 ? "Semifinal" : r === total - 3 ? "Cuartos de final" : "Ronda " + (r + 1);
function pulsador(card) {
  const prev = ls.get("pulsador", { modo: "partida", n: 10, nT: 5, bonus: 1, equipos: EQ_NOM.slice(0, 4), cel: true });
  let modo = prev.modo, tema = null;
  const ins = EQ_NOM.map((_, i) => el("input", { type: "text", value: prev.equipos[i] ?? "", placeholder: "Equipo " + (i + 1), maxlength: 20, style: `border-left:8px solid ${EQ_COL[i]}` }));
  const temaLbl = el("b", null, "Todos los temas");
  const nSel = el("select", { "aria-label": "Preguntas por partida" }, [5, 10, 15, 20, 25, 30].map(n => el("option", { value: n, selected: n == prev.n }, n + " preguntas")));
  const nTSel = el("select", { "aria-label": "Preguntas por enfrentamiento" }, [3, 5, 7, 9].map(n => el("option", { value: n, selected: n == prev.nT }, n + " preguntas por enfrentamiento")));
  const bSel = el("select", { "aria-label": "Preguntas bonus" }, [0, 1, 2, 3].map(n => el("option", { value: n, selected: n == prev.bonus }, n === 0 ? "Sin pregunta bonus" : n === 1 ? "1 pregunta bonus ⭐" : n + " preguntas bonus ⭐")));
  const celChk = el("input", { type: "checkbox", checked: prev.cel && !ART });
  if (ART) celChk.disabled = true;
  const explica = el("p", "muted"); const bEmp = el("button", { class: "btn oro", type: "button" });
  const modos = el("div", "modos", [["partida", "🔴", "Partida", "Todos los equipos compiten en cada pregunta (2 a 8 equipos)."], ["torneo", "🏆", "Torneo", "Llaves de eliminación, uno contra uno, hasta que queda un campeón (3 a 8 equipos)."]]
    .map(([v, ico, t, d]) => el("button", { type: "button", class: "modo", "data-v": v, onclick: () => { modo = v; pintarModo(); } }, el("span", "ico", ico), el("b", null, t), el("span", null, d))));
  function pintarModo() {
    modos.querySelectorAll(".modo").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === modo));
    nSel.hidden = modo === "torneo"; nTSel.hidden = modo !== "torneo";
    bEmp.textContent = modo === "torneo" ? "🏆 Armar el torneo" : "🔴 ¡Comenzar la partida!";
  }
  explica.append("Proyecta esta pantalla. El moderador lee cada pregunta en voz alta y abre los pulsadores: el primer equipo que pulsa su botón rojo responde en voz alta. ",
    el("b", null, `Correcta: +${PTS_P.bien}. Incorrecta: ${PTS_P.mal}`), " (y los otros equipos pueden rebotar). ",
    el("b", null, `Pregunta bonus ⭐: +${PTS_P.bienB} / ${PTS_P.malB}.`), " Los botones rojos están en los celulares de los participantes y también en esta pantalla (teclas 1 a 8).");
  AUD.musica(); onCleanup(() => AUD.parar());
  card.replaceChildren(el("p", "eyebrow", "Juego por equipos con moderador"), el("h2", null, "🏅 Festival deportivo del estudio budista"), modos, explica,
    el("div", "field", el("b", null, "Equipos (deja vacíos los que no juegan)"), el("div", "equipos equipos-8", ins)),
    el("div", "field", el("b", null, "Tema: "), temaLbl, selectorTema(t => { tema = t; temaLbl.textContent = t ? temaNombre(t) : "Todos los temas"; })),
    el("div", "row", nSel, nTSel, bSel),
    el("label", { class: "chk" }, celChk, ART ? " Celulares con PIN: solo en la versión publicada en Vercel" : " Usar los celulares de los participantes (PIN y código QR)"),
    el("div", "row", bEmp, botonSonido()));
  pintarModo();
  bEmp.addEventListener("click", () => {
    const nombres = ins.map(i => i.value.trim()), ids = nombres.map((n, i) => n ? i : -1).filter(i => i >= 0);
    if (ids.length < (modo === "torneo" ? 3 : 2)) { toast(modo === "torneo" ? "El torneo necesita al menos tres equipos" : "Escribe al menos dos equipos"); return; }
    const cfg = { modo, n: Number(nSel.value), nT: Number(nTSel.value), bonus: Number(bSel.value), equipos: nombres, cel: celChk.checked && !ART };
    ls.set("pulsador", cfg); AUD.parar();
    juegoPulsador(card, { ...cfg, ids, tema });
  });
}
async function juegoPulsador(card, cfg) {
  const { ids } = cfg; const nom = i => cfg.equipos[i];
  const pool = shuffle([...B.sel.filter(q => q.a.length === 1 && q.d.length >= 3 && (!cfg.tema || q.t == cfg.tema)).map(q => ({ q, vf: false })),
    ...shuffle(B.vf.filter(q => !cfg.tema || q.t == cfg.tema)).slice(0, 40).map(q => ({ q, vf: true }))]);
  let pIdx = 0; const sacar = () => { const x = pool[pIdx++ % pool.length]; return x; };
  let sala = null, ver = 0, poll = null, teclas = null;
  const parar = () => { clearInterval(poll); poll = null; };
  onCleanup(() => { parar(); if (teclas) document.removeEventListener("keydown", teclas); });
  card.classList.add("proyector", "pulsador-host");
  async function publicar(estado) {
    if (!sala) return null;
    try { return await apiSala({ accion: "publicar", pin: sala.pin, token: sala.token, estado: { ...estado, v: ++ver, juego: "Festival deportivo del estudio budista", equipos: cfg.equipos } }); }
    catch { toast("Problema de conexión con los celulares"); return null; }
  }
  const panel = async () => { if (!sala) return null; try { return await apiSala({ accion: "panel", pin: sala.pin, token: sala.token }); } catch { return null; } };

  // ── Sala con PIN para los celulares
  if (cfg.cel) {
    card.replaceChildren(el("p", "muted", "Creando la sala…"));
    try { sala = await apiSala({ accion: "crear", tipo: "pulsador", juego: "Festival deportivo del estudio budista", equipos: cfg.equipos }); }
    catch (e) { toast(e.codigo === "sin_servicio" ? "Falta conectar la base de datos de salas: se jugará solo con los botones de la pantalla" : "No se pudo crear la sala: se jugará con los botones de la pantalla"); sala = null; }
  }
  if (sala) await lobby(); else empezar();

  function lobby() {
    return new Promise(listo => {
      const enlace = location.origin + location.pathname.replace(/index\.html$/, "") + "#unirse";
      const cols = new Map(ids.map(i => [i, el("div", "lob-lista")]));
      const sinEq = el("div", "lob-lista");
      const bIni = el("button", { class: "btn oro", type: "button", onclick: () => { parar(); AUD.parar(); listo(); empezar(); } }, "Empezar");
      card.replaceChildren(el("p", "eyebrow", "Sala abierta · 🏅 Festival deportivo del estudio budista"), el("h2", null, "Únete con tu celular y elige tu equipo"),
        el("div", "sala-pin", el("div", null, el("span", "muted", "Entra en"), el("b", { class: "enlace" }, enlace.replace(/^https?:\/\//, "")), el("span", "muted", "y escribe el PIN:")),
          el("div", "pin-grande", sala.pin.slice(0, 3) + " " + sala.pin.slice(3)), codigoQR(enlace + "-" + sala.pin, "o escanea con la cámara")),
        el("div", "lob-equipos", ids.map(i => el("div", { class: "lob-eq", style: `--c:${EQ_COL[i]}` }, el("b", null, nom(i)), cols.get(i))),
          el("div", { class: "lob-eq", style: "--c:#8a8a99" }, el("b", null, "Eligiendo equipo…"), sinEq)),
        el("p", "hint", "Los equipos también pueden jugar sin celular: en cada pregunta aparecen sus botones rojos en esta pantalla (teclas 1 a 8)."),
        el("div", "row", bIni, botonSonido()));
      AUD.musica();
      const vistos = new Map();
      const tick = async () => { const r = await panel(); if (!r) return;
        r.jugadores.forEach(j => { const dest = j.eq != null && cols.has(j.eq) ? cols.get(j.eq) : sinEq; let b = vistos.get(j.id);
          if (!b) { b = el("span", "burbuja", j.n); vistos.set(j.id, b); AUD.tic(); } if (b.parentNode !== dest) dest.append(b); }); };
      tick(); poll = setInterval(tick, 1500);
    });
  }
  function empezar() {
    if (cfg.modo === "torneo") torneo(); else partida({ ids, N: cfg.n, nBonus: cfg.bonus, titulo: "Partida", fin: m => finPartida(m) });
  }

  // ── Una partida (todos los equipos de ids compiten en cada pregunta)
  function partida({ ids: eqs, N, nBonus, titulo, fin, desempate }) {
    const marc = Object.fromEntries(eqs.map(i => [i, 0]));
    const bonusSet = new Set(shuffle([...Array(N).keys()]).slice(0, nBonus));
    let k = 0, extra = 0;
    pregunta();
    function marcador() {
      return el("div", "marcador", eqs.map(i => el("div", { class: "marc-eq", "data-eq": i, style: `--c:${EQ_COL[i]}` }, el("span", "nom", nom(i)), el("b", "pts", String(marc[i])))));
    }
    function pregunta() {
      const { q, vf } = sacar(); const bonus = !extra && bonusSet.has(k);
      const opciones = vf ? [{ t: "Verdadero", ok: q.v }, { t: "Falso", ok: !q.v }] : shuffle([{ t: q.a[0], ok: true }, ...shuffle(q.d).slice(0, 3).map(t => ({ t, ok: false }))]);
      const correcta = opciones.findIndex(o => o.ok); const texto = vf ? q.s : q.q;
      const fallaron = new Set(); let est = "leer", turno = null, tick = null;
      const mEl = marcador();
      const zonaBot = el("div", "pulsadores");
      const ctrl = el("div", "row mod-ctrl");
      const aviso = el("div", "mod-aviso");
      const ojo = el("button", { class: "btn linea sm ojo", type: "button" }, "👁 Mantén presionado: respuesta (solo moderador)");
      const verR = v => { ojo.textContent = v ? "✓ " + LETRAS[correcta] + ") " + opciones[correcta].t : "👁 Mantén presionado: respuesta (solo moderador)"; };
      ["mousedown", "touchstart"].forEach(ev => ojo.addEventListener(ev, e => { e.preventDefault(); verR(true); }));
      ["mouseup", "mouseleave", "touchend", "touchcancel"].forEach(ev => ojo.addEventListener(ev, () => verR(false)));
      const opts = el("div", "opts" + (vf ? " vf2" : ""), opciones.map((o, j) => el("div", "opt", el("span", "box", vf ? (j ? "F" : "V") : LETRAS[j]), el("span", null, o.t))));
      const titK = extra ? `${titulo} · ⚡ Desempate ${extra}` : `${titulo} · Pregunta ${k + 1} de ${N}`;
      card.replaceChildren(el("div", "hud", el("span", "muted", titK), q.t ? el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)) : ""), mEl,
        bonus ? el("div", "bonus-banner", "⭐ PREGUNTA BONUS ⭐ ", el("small", null, `+${PTS_P.bienB} / ${PTS_P.malB}`)) : "",
        el("p", "qtext pulsador-q", texto), opts, aviso, zonaBot, ctrl, ojo);
      if (bonus) { AUD.fanfarria(); confeti(40); }
      const pub = extraP => publicar({ titulo: titK, bonus, q: texto, opciones: opciones.map(o => o.t), marcador: marc, activos: eqs.filter(i => !fallaron.has(i)), ...extraP });
      pub({ fase: "pregunta" });
      leer();
      function leer() {
        est = "leer"; aviso.replaceChildren(el("p", "muted", "🎙️ Moderador: lee la pregunta en voz alta y luego abre los pulsadores."));
        zonaBot.replaceChildren();
        ctrl.replaceChildren(el("button", { class: "btn oro grande", type: "button", onclick: abrir }, "🔴 Abrir pulsadores (espacio)"),
          el("button", { class: "btn linea", type: "button", onclick: () => revelar(null) }, "Saltar y mostrar respuesta"));
        teclado();
      }
      async function abrir() {
        if (est !== "leer" && est !== "rebote") return;
        est = "abriendo"; ctrl.replaceChildren(el("p", "muted", "Abriendo pulsadores…"));
        await pub({ fase: "pulsador" });
        est = "abierto";
        const activos = eqs.filter(i => !fallaron.has(i));
        aviso.replaceChildren(el("p", "abierto-txt", "¡PULSADORES ABIERTOS!"));
        zonaBot.replaceChildren(...activos.map(i => el("button", { class: "boton-rojo mini", type: "button", style: `--c:${EQ_COL[i]}`, onclick: () => gana(i, "en pantalla") },
          el("span", "cara"), el("b", null, nom(i)), el("small", null, "tecla " + (eqs.indexOf(i) + 1)))));
        ctrl.replaceChildren(el("button", { class: "btn linea", type: "button", onclick: () => revelar(null) }, "Nadie pulsó: mostrar respuesta"));
        AUD.tic();
        if (sala) { parar(); poll = setInterval(async () => { if (est !== "abierto") return parar(); const r = await panel(); if (r && r.pulsador && r.pulsador.v === ver && est === "abierto") gana(r.pulsador.eq, r.pulsador.n); }, 300); }
      }
      function gana(i, quien) {
        if (est !== "abierto" || fallaron.has(i) || !eqs.includes(i)) return;
        est = "turno"; turno = i; parar(); AUD.timbre();
        const SEG = 10, t0 = Date.now(); const tb = el("i", { style: "width:100%" });
        aviso.replaceChildren(el("div", { class: "turno-flash", style: `--c:${EQ_COL[i]}` }, el("span", null, "🔴"), el("b", null, nom(i)), el("small", null, quien === "en pantalla" ? "pulsó primero" : `${quien} pulsó primero`)),
          el("div", "timebar", tb));
        zonaBot.replaceChildren();
        ctrl.replaceChildren(el("button", { class: "btn bien grande", type: "button", onclick: () => juzgar(true) }, "✓ Correcta (C)"),
          el("button", { class: "btn mal grande", type: "button", onclick: () => juzgar(false) }, "✗ Incorrecta (X)"));
        tick = setInterval(() => { const r = SEG - (Date.now() - t0) / 1000; tb.style.width = Math.max(0, 100 * r / SEG) + "%"; if (r <= 3 && r > 0) AUD.tic(); if (r <= 0) clearInterval(tick); }, 200);
        onCleanup(() => clearInterval(tick));
        pub({ fase: "turno", eq: i, quien: quien === "en pantalla" ? "" : quien });
      }
      function juzgar(ok) {
        if (est !== "turno") return; clearInterval(tick);
        const i = turno; const pts = ok ? (bonus ? PTS_P.bienB : PTS_P.bien) : (bonus ? PTS_P.malB : PTS_P.mal);
        const antes = marc[i]; marc[i] += pts;
        const chip = mEl.querySelector(`[data-eq="${i}"]`); contar(chip.querySelector(".pts"), antes, marc[i]); chip.classList.remove("sube", "baja"); void chip.offsetWidth; chip.classList.add(ok ? "sube" : "baja");
        flotar(chip, (pts > 0 ? "+" : "") + pts, ok ? "#2E9E5B" : "#C2413A");
        if (q.t) registrar(q.t, ok);
        if (ok) { AUD.ok(); return revelar(i, pts); }
        AUD.mal(); fallaron.add(i);
        const quedan = eqs.filter(x => !fallaron.has(x));
        if (!quedan.length) return revelar(null, pts, i);
        est = "rebote";
        aviso.replaceChildren(el("div", "verdict bad", el("span", "ico", "✗"), `${nom(i)}: incorrecta (${pts}). ¿Rebote para ${quedan.map(nom).join(", ")}?`));
        ctrl.replaceChildren(el("button", { class: "btn oro grande", type: "button", onclick: abrir }, "🔁 Rebote: abrir pulsadores (espacio)"),
          el("button", { class: "btn linea", type: "button", onclick: () => revelar(null, pts, i) }, "Mostrar respuesta y seguir"));
        pub({ fase: "resultado", ok: false, eq: i, pts, rebote: true });
      }
      function revelar(ganador, pts, fallo) {
        est = "fin"; clearInterval(tick); parar(); if (teclas) { document.removeEventListener("keydown", teclas); teclas = null; }
        opts.querySelectorAll(".opt").forEach((b, j) => { if (j === correcta) b.classList.add("ok"); });
        ojo.remove(); zonaBot.replaceChildren();
        aviso.replaceChildren(ganador != null ? el("div", "verdict ok", el("span", "ico", "✓"), `¡${nom(ganador)} acertó! +${pts}`)
          : el("div", "verdict", el("span", "ico", "💡"), "Respuesta: " + opciones[correcta].t));
        const ultima = !extra && k + 1 >= N;
        const sigue = () => {
          if (extra || ultima) { // ¿terminó la partida?
            const orden = eqs.slice().sort((a, b) => marc[b] - marc[a]);
            if (desempate && marc[orden[0]] === marc[orden[1]]) { extra++; return pregunta(); }
            return fin(marc);
          }
          k++; pregunta();
        };
        ctrl.replaceChildren(el("button", { class: "btn oro grande", type: "button", onclick: sigue }, ultima || extra ? "Ver resultado →" : "Siguiente pregunta → (N)"));
        card.insertBefore(bloqueCita(q), ctrl);
        pub({ fase: "respuesta", ok: ganador != null, eq: ganador ?? fallo ?? null, pts: pts ?? 0, respuesta: opciones[correcta].t });
        teclas = e => { if (e.key === "n" || e.key === "N") { document.removeEventListener("keydown", teclas); teclas = null; sigue(); } };
        document.addEventListener("keydown", teclas);
      }
      function teclado() {
        if (teclas) document.removeEventListener("keydown", teclas);
        teclas = e => {
          if (e.target.closest && e.target.closest("input,textarea,select")) return;
          if (e.key === " " && (est === "leer" || est === "rebote")) { e.preventDefault(); abrir(); }
          else if (/^[1-8]$/.test(e.key) && est === "abierto") { const i = eqs[Number(e.key) - 1]; if (i != null) gana(i, "en pantalla"); }
          else if ((e.key === "c" || e.key === "C") && est === "turno") juzgar(true);
          else if ((e.key === "x" || e.key === "X") && est === "turno") juzgar(false);
        };
        document.addEventListener("keydown", teclas);
      }
    }
  }
  function finPartida(marc) {
    const orden = ids.slice().sort((a, b) => marc[b] - marc[a]).map(i => ({ n: nom(i), pts: marc[i], i }));
    publicar({ fase: "fin", marcador: marc, ganador: orden[0].i, empate: orden[1] && orden[1].pts === orden[0].pts });
    card.replaceChildren(el("h2", null, "¡Resultado final!"), el("p", "muted", "🏅 Festival deportivo del estudio budista"), podio(orden), el("h3", null, "Posiciones"), carrera(orden),
      el("div", "row", el("button", { class: "btn oro", onclick: () => { card.classList.remove("proyector", "pulsador-host"); pulsador(card); } }, "Jugar otra vez"), el("a", { class: "btn linea", href: "#juegos" }, "Otros juegos")));
    confeti(160); AUD.fanfarria();
  }

  // ── Torneo: llaves de eliminación directa
  function torneo() {
    let size = 2; while (size < ids.length) size *= 2;
    const S = [...shuffle(ids), ...Array(size - ids.length).fill(null)];
    const rondas = [Array.from({ length: size / 2 }, (_, j) => ({ a: S[j], b: S[size - 1 - j], g: null }))];
    for (let n = size / 4; n >= 1; n /= 2) rondas.push(Array.from({ length: n }, () => ({ a: undefined, b: undefined, g: null })));
    const propagar = () => rondas.forEach((r, ri) => r.forEach((m, j) => {
      if (m.g == null && ri === 0 && (m.a == null) !== (m.b == null)) m.g = m.a ?? m.b; // pase directo
      if (m.g != null && rondas[ri + 1]) rondas[ri + 1][j >> 1][j % 2 ? "b" : "a"] = m.g;
    }));
    propagar();
    const compacta = () => rondas.map((r, ri) => ({ t: nombreRonda(ri, rondas.length), m: r.map(m => [m.a ?? null, m.b ?? null, m.g ?? null, m.pa ?? null, m.pb ?? null]) }));
    paso();
    function paso() {
      let ri = -1, m = null;
      for (let r = 0; r < rondas.length && !m; r++) { const x = rondas[r].find(x => x.g == null && x.a != null && x.b != null); if (x) { m = x; ri = r; } }
      if (!m) return campeon();
      publicar({ fase: "llave", llave: compacta(), siguiente: [m.a, m.b], ronda: nombreRonda(ri, rondas.length) });
      card.replaceChildren(el("p", "eyebrow", "Torneo · " + nombreRonda(ri, rondas.length)), el("h2", null, "Llaves del torneo"), llave(rondas, m),
        el("div", "versus", el("span", { class: "vs-eq", style: `--c:${EQ_COL[m.a]}` }, nom(m.a)), el("b", null, "VS"), el("span", { class: "vs-eq", style: `--c:${EQ_COL[m.b]}` }, nom(m.b))),
        el("p", "muted", `${cfg.nT} preguntas. Si hay empate, preguntas de desempate hasta que uno gane.`),
        el("div", "row", el("button", { class: "btn oro grande", type: "button", onclick: () => partida({ ids: [m.a, m.b], N: cfg.nT, nBonus: Math.min(cfg.bonus, cfg.nT), titulo: nombreRonda(ri, rondas.length), desempate: true,
          fin: marc => { m.pa = marc[m.a]; m.pb = marc[m.b]; m.g = marc[m.a] > marc[m.b] ? m.a : m.b; propagar(); resultadoDuelo(m, ri); } }) }, "🔴 ¡A jugar!"), botonSonido()));
      AUD.musica(); onCleanup(() => AUD.parar());
    }
    function resultadoDuelo(m, ri) {
      AUD.fanfarria(); confeti(80);
      publicar({ fase: "llave", llave: compacta(), gano: m.g, ronda: nombreRonda(ri, rondas.length) });
      card.replaceChildren(el("p", "eyebrow", "Torneo · " + nombreRonda(ri, rondas.length)), el("h2", null, `¡${nom(m.g)} avanza!`),
        el("p", "medal", `${nom(m.a)} ${m.pa} · ${m.pb} ${nom(m.b)}`), llave(rondas, m, true),
        el("div", "row", el("button", { class: "btn oro grande", type: "button", onclick: paso }, "Siguiente enfrentamiento →")));
    }
    function campeon() {
      const g = rondas[rondas.length - 1][0].g;
      publicar({ fase: "fin", llave: compacta(), ganador: g, torneo: true });
      card.replaceChildren(el("div", { class: "campeon", style: `--c:${EQ_COL[g]}` }, el("span", "copa", "🏆"), el("p", "eyebrow", "Campeón del torneo"), el("h2", null, nom(g))),
        llave(rondas, null, true),
        el("div", "row", el("button", { class: "btn oro", onclick: () => { card.classList.remove("proyector", "pulsador-host"); pulsador(card); } }, "Nuevo torneo"), el("a", { class: "btn linea", href: "#juegos" }, "Otros juegos")));
      confeti(220); AUD.fanfarria();
    }
  }
  function llave(rondas, actual, anim) {
    const fila = (t, m, p, r) => el("div", { class: "llave-eq" + (m.g != null && t != null && t === m.g ? " gana" : m.g != null && t != null ? " pierde" : ""), style: t != null ? `--c:${EQ_COL[t]}` : "" },
      el("span", "punto"), el("span", "n", t != null ? nom(t) : r === 0 ? "pase directo" : "—"), p != null ? el("b", null, String(p)) : "");
    const total = rondas.length;
    return el("div", { class: "llave" + (anim ? " anim" : ""), style: `grid-template-columns:repeat(${total + 1},minmax(120px,1fr))` },
      rondas.map((r, ri) => el("div", "llave-col", el("b", "llave-tit", nombreRonda(ri, total)),
        el("div", "llave-ms", r.map(m => el("div", "llave-m" + (m === actual ? " actual" : ""), fila(m.a, m, m.pa, ri), fila(m.b, m, m.pb, ri)))))),
      el("div", "llave-col", el("b", "llave-tit", "Campeón"), el("div", "llave-ms", el("div", "llave-m campeon-m", (() => { const g = rondas[total - 1][0].g;
        return el("div", { class: "llave-eq" + (g != null ? " gana" : ""), style: g != null ? `--c:${EQ_COL[g]}` : "" }, el("span", null, "🏆"), el("span", "n", g != null ? nom(g) : "?")); })()))));
  }
}

// ───────────────────────────────────────── ¿CÓMO SE JUEGA? (tutoriales animados)
// Cada juego tiene una explicación paso a paso: una pantalla en miniatura donde un dedo animado toca,
// escribe y elige, con una frase sencilla debajo. Avanza sola; se puede pausar y moverse entre pasos.
// Acciones: d (mover el dedo y tocar), c ([selector, clase] añade clase), x ([selector, texto]),
// e ([selector, texto] escribir letra a letra), w (esperar ms), f ([selector, texto, color] texto flotante).
const OPS4 = (ok = 1, txt = ["Opción A", "Opción B", "Opción C", "Opción D"]) => '<div class="tm-ops">' + txt.map((t, i) => `<span class="tm-op${i === ok ? " c" : ""}" data-i="${i}"><i>${"ABCD"[i]}</i>${t}</span>`).join("") + "</div>";
const PIN_PASO = { t: "📱 También con celulares: toca «Jugar con PIN», proyecta la pantalla y cada participante responde desde su teléfono. Las posiciones se ven al final.",
  h: '<div class="tm-fila"><div class="tm-tv"><b>PIN</b><span class="tm-pin">482 913</span><span class="tm-qr"></span></div><div class="tm-cel"><span class="tm-mini">PIN</span><span class="tm-in" id="tp">______</span><span class="tm-b oro" id="tb">¡Entrar!</span></div></div>',
  a: [{ e: ["#tp", "482913"] }, { d: "#tb" }, { c: [".tm-cel", "ok"] }, { x: ["#tb", "¡Estás dentro! ✓"] }] };
const TUTORIAL = {
  pulsador: [
    { t: "Escribe los nombres de los equipos (2 a 8) y elige: «Partida» (todos contra todos) o «Torneo» (llaves de eliminación). Elige también cuántas preguntas y cuántas bonus.",
      h: '<div class="tm-cols"><span class="tm-in eq1" id="e1"></span><span class="tm-in eq2" id="e2"></span><span class="tm-in eq3" id="e3"></span></div><div class="tm-fila"><span class="tm-b" id="m1">🔴 Partida</span><span class="tm-b" id="m2">🏆 Torneo</span></div>',
      a: [{ e: ["#e1", "Loto"] }, { e: ["#e2", "Bambú"] }, { e: ["#e3", "León"] }, { d: "#m1" }, { c: ["#m1", "sel"] }] },
    { t: "Cada participante entra con el PIN (o el código QR) y elige su equipo en el celular.",
      h: '<div class="tm-fila"><div class="tm-tv"><b>PIN</b><span class="tm-pin">305 771</span><span class="tm-qr"></span></div><div class="tm-cel"><span class="tm-mini">Elige tu equipo</span><span class="tm-b eq1" id="q1">Loto</span><span class="tm-b eq2" id="q2">Bambú</span><span class="tm-b eq3">León</span></div></div>',
      a: [{ d: "#q2" }, { c: ["#q2", "sel"] }, { x: [".tm-cel .tm-mini", "¡Estás en Bambú!"] }] },
    { t: "El moderador lee la pregunta en voz alta. Cuando termina, abre los pulsadores (botón o barra espaciadora).",
      h: '<p class="tm-q">¿Qué significa «Myo»?</p><div class="tm-fila"><span class="tm-b oro" id="ab">🔴 Abrir pulsadores</span></div><div class="tm-cel chico"><span class="tm-rojo gris" id="rj"></span><span class="tm-mini" id="rt">Espera…</span></div>',
      a: [{ w: 600 }, { d: "#ab" }, { c: ["#rj", "listo"] }, { x: ["#rt", "¡PULSA!"] }] },
    { t: "¡Velocidad! El primer equipo que pulsa su botón rojo gana el turno y responde en voz alta. Sin celular, se pulsa en la pantalla o con las teclas 1 a 8.",
      h: '<div class="tm-fila"><div class="tm-cel chico"><span class="tm-rojo listo" id="r1"></span><span class="tm-mini">Bambú</span></div><div class="tm-cel chico"><span class="tm-rojo listo" id="r2"></span><span class="tm-mini">Loto</span></div><div class="tm-tv"><span class="tm-flash" id="fl">…</span></div></div>',
      a: [{ d: "#r1" }, { c: ["#r1", "pulsado"] }, { x: ["#fl", "¡BAMBÚ!"] }, { c: ["#fl", "on"] }, { c: ["#r2", "gris"] }] },
    { t: "El moderador marca si es correcta (+100) o incorrecta (−50). Si falla, los otros equipos pueden rebotar.",
      h: '<div class="tm-marc"><span class="eq1">Loto <b id="p1">0</b></span><span class="eq2">Bambú <b id="p2">0</b></span></div><div class="tm-fila"><span class="tm-b ok" id="ok">✓ Correcta</span><span class="tm-b mal">✗ Incorrecta</span></div>',
      a: [{ d: "#ok" }, { x: ["#p2", "100"] }, { f: ["#p2", "+100", "#2E9E5B"] }] },
    { t: "⭐ Pregunta bonus: vale +300 si se acierta y −100 si se falla. ¡Hay que estar seguros antes de pulsar!",
      h: '<div class="tm-bonus">⭐ PREGUNTA BONUS ⭐</div><p class="tm-q">¿Cuál es la Ley mística?</p>', a: [{ c: [".tm-bonus", "on"] }, { w: 1200 }] },
    { t: "Modo torneo: los equipos se enfrentan uno contra uno. El ganador avanza en las llaves hasta que queda un campeón 🏆.",
      h: '<div class="tm-llave"><div><span id="l1">Loto</span><span id="l2">León</span></div><div><span id="l3">Bambú</span><span id="l4">Sol</span></div><div class="fin"><span id="lf">?</span></div></div>',
      a: [{ c: ["#l1", "gana"] }, { c: ["#l2", "pierde"] }, { w: 500 }, { c: ["#l3", "gana"] }, { c: ["#l4", "pierde"] }, { w: 500 }, { x: ["#lf", "🏆 Bambú"] }, { c: ["#lf", "gana"] }] },
  ],
  concurso: [
    { t: "Escribe los equipos, elige el tema, el número de preguntas y los segundos. Luego toca «¡Comenzar concurso!».",
      h: '<div class="tm-cols"><span class="tm-in" id="e1"></span><span class="tm-in" id="e2"></span></div><div class="tm-fila"><span class="tm-b oro" id="go">¡Comenzar concurso!</span></div>',
      a: [{ e: ["#e1", "Loto"] }, { e: ["#e2", "Bambú"] }, { d: "#go" }] },
    { t: "Cuenta regresiva y pregunta. Cada equipo dice su respuesta (o levanta el símbolo) y quien facilita la marca en la fila del equipo.",
      h: '<p class="tm-q">¿Quién inscribió el Gohonzon?</p><div class="tm-sim"><span>🪷</span><span>☾</span><span>☀</span><span>✦</span></div><div class="tm-filaeq"><b>Loto</b><span>🪷</span><span id="s2">☾</span><span>☀</span><span>✦</span></div>',
      a: [{ d: "#s2" }, { c: ["#s2", "sel"] }] },
    { t: "Cuanto antes se marque la respuesta correcta, más puntos. Las rachas de aciertos suman un bono 🔥.",
      h: '<div class="tm-barras"><i style="--h:30%"></i><i class="c" style="--h:90%"></i><i style="--h:15%"></i><i style="--h:8%"></i></div><p class="tm-q" id="pt">Loto +950 🔥2</p>', a: [{ c: [".tm-barras", "on"] }, { f: ["#pt", "+950", "#2E9E5B"] }] },
    { t: "Al final: podio y carrera de posiciones. ¡Aplausos para todos!",
      h: '<div class="tm-podio"><span style="--h:60%">2</span><span class="c" style="--h:95%">🥇</span><span style="--h:40%">3</span></div>', a: [{ c: [".tm-podio", "on"] }, { w: 1200 }] },
    PIN_PASO,
  ],
  relampago: [
    { t: "Tienes 60 segundos. Toca «¡Empezar!».", h: '<div class="tm-fila"><span class="tm-b oro" id="go">¡Empezar!</span></div><div class="tm-reloj">⏱ 60</div>', a: [{ d: "#go" }] },
    { t: "Lee la afirmación y toca «Verdadero» o «Falso» (o las teclas V y F). La tarjeta sale volando.",
      h: '<div class="tm-carta" id="ct">El daimoku es la práctica principal.</div><div class="tm-fila"><span class="tm-b ok" id="v">Verdadero</span><span class="tm-b mal">Falso</span></div>',
      a: [{ d: "#v" }, { c: ["#ct", "vuela"] }, { f: [".tm-fila", "+95", "#2E9E5B"] }] },
    { t: "Cada acierto seguido sube tu racha 🔥 y te da más puntos. Al final repasas las que fallaste, con su página del folleto.",
      h: '<div class="tm-racha" id="rc">🔥 Racha x1</div>', a: [{ x: ["#rc", "🔥 Racha x2"] }, { c: ["#rc", "pop"] }, { w: 500 }, { x: ["#rc", "🔥 Racha x3"] }, { c: ["#rc", "pop2"] }] },
    PIN_PASO,
  ],
  torre: [
    { t: "Elige un tema. Son doce pisos: con cada respuesta correcta, el peregrino sube un piso.",
      h: '<div class="tm-torre"><i></i><i></i><i class="seg"></i><i></i><span class="tm-pere" id="pe">🧑</span></div><div class="tm-lado">' + OPS4(1) + '</div>',
      a: [{ d: '.tm-op[data-i="1"]' }, { c: ['.tm-op[data-i="1"]', "ok"] }, { c: ["#pe", "p1"] }] },
    { t: "Los pisos 4 y 8 son seguros 🛡️: si fallas, el peregrino resbala hasta el último piso seguro y ahí termina el ascenso.",
      h: '<div class="tm-torre"><i></i><i></i><i class="seg"></i><i></i><span class="tm-pere p4" id="pe">🧑</span></div><div class="tm-lado">' + OPS4(2) + '</div>',
      a: [{ d: '.tm-op[data-i="0"]' }, { c: ['.tm-op[data-i="0"]', "bad"] }, { c: ['.tm-op[data-i="2"]', "ok"] }, { c: ["#pe", "p3"] }] },
    { t: "Tienes dos comodines: «½ Mitad» quita dos opciones incorrectas y «📖 Pista» te muestra la página del folleto.",
      h: OPS4(3) + '<div class="tm-fila"><span class="tm-b" id="mi">½ Mitad</span><span class="tm-b">📖 Pista</span></div>',
      a: [{ d: "#mi" }, { c: ['.tm-op[data-i="0"]', "fuera"] }, { c: ['.tm-op[data-i="1"]', "fuera"] }] },
    PIN_PASO,
  ],
  citas: [
    { t: "Lee la cita del Gosho o de Sensei: le falta una palabra. Toca la que crees correcta y vuela al hueco.",
      h: '<div class="tm-cita">«Yo, Nichiren, he inscrito mi vida en tinta <span class="tm-hueco" id="hu">____</span>…»</div><div class="tm-fila"><span class="tm-b">china</span><span class="tm-b" id="w">sumi</span><span class="tm-b">roja</span></div>',
      a: [{ d: "#w" }, { x: ["#hu", "sumi"] }, { c: ["#hu", "lleno"] }] },
    { t: "Con cada acierto crece un nudo del bambú 🎋. Debajo aparece el pasaje del folleto con el botón para ver la página.",
      h: '<div class="tm-bambu"><i class="v"></i><i class="v"></i><i id="n3"></i><i></i></div>', a: [{ c: ["#n3", "v"] }, { w: 900 }] },
    PIN_PASO,
  ],
  parejas: [
    { t: "Elige un juego de cartas. Voltea dos: un concepto y su significado.",
      h: '<div class="tm-memo"><span id="c1">🪷</span><span>🪷</span><span id="c3">🪷</span><span>🪷</span></div>',
      a: [{ d: "#c1" }, { x: ["#c1", "Myo"] }, { c: ["#c1", "up"] }, { d: "#c3" }, { x: ["#c3", "Maravilloso"] }, { c: ["#c3", "up"] }, { c: ["#c1", "ok"] }, { c: ["#c3", "ok"] }] },
    { t: "Si coinciden, quedan descubiertas. Si no, se vuelven a tapar: ¡recuerda dónde estaban! Menos movimientos, más puntos.",
      h: '<div class="tm-memo"><span class="up ok">Myo</span><span id="c2">🪷</span><span class="up ok">Maravilloso</span><span id="c4">🪷</span></div>',
      a: [{ d: "#c2" }, { x: ["#c2", "Ho"] }, { c: ["#c2", "up"] }, { d: "#c4" }, { x: ["#c4", "Kyo"] }, { c: ["#c4", "up"] }, { c: ["#c2", "mal"] }, { c: ["#c4", "mal"] }, { w: 700 }, { x: ["#c2", "🪷"] }, { x: ["#c4", "🪷"] }] },
    PIN_PASO,
  ],
  cronologia: [
    { t: "Toca los sucesos en el orden en que ocurrieron, del más antiguo al más reciente. Aparece el número de cada uno.",
      h: '<div class="tm-lista"><span id="a">Fundación de la Soka Gakkai</span><span id="b">Nacimiento de Nichiren</span><span id="c">Muerte de Shakyamuni</span></div>',
      a: [{ d: "#c" }, { c: ["#c", "n1"] }, { d: "#b" }, { c: ["#b", "n2"] }, { d: "#a" }, { c: ["#a", "n3"] }] },
    { t: "Toca «Comprobar orden»: en verde los que acertaste. Toca un suceso para ver la página del folleto que lo cuenta.",
      h: '<div class="tm-lista"><span class="n1 ok">Muerte de Shakyamuni</span><span class="n2 ok">Nacimiento de Nichiren</span><span class="n3 ok">Fundación de la Soka Gakkai</span></div><div class="tm-fila"><span class="tm-b oro" id="co">Comprobar orden</span></div>',
      a: [{ d: "#co" }, { c: [".tm-lista", "rev"] }] },
    PIN_PASO,
  ],
  capciosas: [
    { t: "Cada pregunta esconde una trampa: una opción que suena muy bien. Lee con calma y elige.",
      h: '<p class="tm-q">¿Para qué existe el mentor?</p>' + OPS4(2, ["Para dar órdenes", "Para resolverlo todo", "Para hacer surgir tu potencial", "Para ser admirado"]),
      a: [{ d: '.tm-op[data-i="2"]' }, { c: ['.tm-op[data-i="2"]', "sel"] }] },
    { t: "Luego apuesta: «¡Segurísimo!» (+200 si aciertas, −100 si fallas) o «Creo que sí» (+100 / 0).",
      h: '<div class="tm-apuesta"><b>¿Seguro?</b><span class="tm-b oro" id="s">🔒 ¡Segurísimo!</span><span class="tm-b">🤔 Creo que sí</span></div>', a: [{ d: "#s" }, { f: [".tm-apuesta", "+200 🛡️", "#2E9E5B"] }] },
    { t: "Si caes, la trampa 🪤 se cierra y te explica por qué esa opción era engañosa.",
      h: '<div class="tm-trampa">🪤 <b>La trampa:</b> el mentor no reemplaza al discípulo.</div>', a: [{ c: [".tm-trampa", "on"] }, { w: 1000 }] },
    PIN_PASO,
  ],
  numero: [
    { t: "La respuesta es un número: un año, una cantidad, un plazo. Desliza la flecha (o escribe el número).",
      h: '<p class="tm-q">¿En qué año nació Nichiren?</p><div class="tm-regla"><span class="tm-flecha" id="fx">⬇</span></div><div class="tm-fila"><span class="tm-in" id="nv">1250</span></div>',
      a: [{ c: ["#fx", "mueve"] }, { x: ["#nv", "1222"] }] },
    { t: "Toca «Lanzar»: la flecha se clava y aparece el blanco 🎯. En el blanco, 1000 puntos; cuanto más lejos, menos.",
      h: '<div class="tm-regla"><span class="tm-flecha a" id="fx">⬇</span><span class="tm-blanco" id="bl">🎯 1222</span></div><div class="tm-fila"><span class="tm-b oro" id="la">🎯 Lanzar</span></div>',
      a: [{ d: "#la" }, { c: ["#fx", "cae"] }, { c: ["#bl", "on"] }, { f: ["#bl", "+1000", "#2E9E5B"] }] },
    PIN_PASO,
  ],
  palabra: [
    { t: "Escribe tú la palabra que falta en la cita. No importan las tildes ni las mayúsculas.",
      h: '<div class="tm-cita">«No debes morir. ¡Por favor, no <span class="tm-fichas" id="fi"><i>m</i><i>u</i><i>e</i><i>r</i><i>a</i><i>s</i></span>!»</div><div class="tm-fila"><span class="tm-in" id="pw"></span><span class="tm-b oro" id="cp">Comprobar</span></div>',
      a: [{ e: ["#pw", "mueras"] }, { d: "#cp" }, { c: ["#fi", "vista"] }] },
    { t: "¿No te sale? Pide «💡 Una letra»: se voltea una ficha, pero restas 50 puntos. Tienes dos intentos.",
      h: '<div class="tm-cita"><span class="tm-fichas" id="fi"><i>v</i><i>a</i><i>l</i><i>o</i><i>r</i></span></div><div class="tm-fila"><span class="tm-b" id="pi">💡 Una letra (−50)</span></div>',
      a: [{ d: "#pi" }, { c: ["#fi", "una"] }] },
    PIN_PASO,
  ],
  supervivencia: [
    { t: "Tu loto tiene tres pétalos: son tus vidas. Tienes 15 segundos por pregunta.",
      h: '<div class="tm-loto"><i id="p1"></i><i id="p2"></i><i id="p3"></i></div>' + OPS4(0), a: [{ d: '.tm-op[data-i="0"]' }, { c: ['.tm-op[data-i="0"]', "ok"] }, { c: [".tm-loto", "brilla"] }] },
    { t: "Cada error, o tiempo agotado, hace caer un pétalo 🥀. Sin pétalos, termina el juego. Los pétalos que te queden al final suman puntos.",
      h: '<div class="tm-loto"><i id="p1"></i><i id="p2"></i><i id="p3"></i></div>' + OPS4(1), a: [{ d: '.tm-op[data-i="3"]' }, { c: ['.tm-op[data-i="3"]', "bad"] }, { c: ["#p1", "cae"] }] },
    PIN_PASO,
  ],
  cofres: [
    { t: "Responde la pregunta. Cada acierto suma 100 puntos…", h: OPS4(2), a: [{ d: '.tm-op[data-i="2"]' }, { c: ['.tm-op[data-i="2"]', "ok"] }] },
    { t: "…y te deja abrir uno de tres cofres 💎: +100, +250, +500, puntos dobles… ¡o un cofre vacío!",
      h: '<div class="tm-cofres"><span id="k1"><em>+250</em></span><span id="k2"><em>×2</em></span><span id="k3"><em>Vacío</em></span></div>',
      a: [{ d: "#k2" }, { c: ["#k2", "abre"] }, { w: 500 }, { c: ["#k1", "abre"] }, { c: ["#k3", "abre"] }] },
    PIN_PASO,
  ],
};
function comoSeJuega(j) {
  const pasos = TUTORIAL[j.id]; if (!pasos) return;
  let i = 0, jugando = true, token = 0, sig = null;
  const pantalla = el("div", "tuto-pantalla"); const dedo = el("span", "tuto-dedo", "👆");
  const txt = el("p", "tuto-txt"); const puntos = el("div", "tuto-puntos");
  const bPlay = el("button", { class: "btn linea sm", type: "button", onclick: () => { jugando = !jugando; pintarPlay(); if (jugando) mostrar(i); } });
  const pintarPlay = () => bPlay.textContent = jugando ? "⏸ Pausa" : "▶ Seguir";
  const cerrar = () => { token++; clearTimeout(sig); fondo.remove(); document.removeEventListener("keydown", tecla); document.body.style.overflow = ""; };
  const fondo = el("div", { class: "tuto-fondo", role: "dialog", "aria-modal": "true", "aria-label": "Cómo se juega " + j.t, onclick: e => { if (e.target === fondo) cerrar(); } },
    el("div", "tuto-caja",
      el("div", "tuto-cab", el("span", "ico", j.ico), el("div", null, el("p", "eyebrow", "¿Cómo se juega?"), el("h2", null, j.t)), el("button", { class: "tuto-x", type: "button", "aria-label": "Cerrar", onclick: cerrar }, "✕")),
      el("div", "tuto-escena", pantalla, dedo), txt, puntos,
      el("div", "row tuto-ctrl", el("button", { class: "btn linea sm", type: "button", onclick: () => mostrar(Math.max(0, i - 1)) }, "◀ Anterior"), bPlay,
        el("button", { class: "btn oro sm", type: "button", onclick: () => i + 1 < pasos.length ? mostrar(i + 1) : cerrar() }, "Siguiente ▶"))));
  const tecla = e => { if (e.key === "Escape") cerrar(); if (e.key === "ArrowRight") mostrar(Math.min(pasos.length - 1, i + 1)); if (e.key === "ArrowLeft") mostrar(Math.max(0, i - 1)); };
  document.addEventListener("keydown", tecla); onCleanup(cerrar);
  document.body.style.overflow = "hidden"; document.body.append(fondo); pintarPlay();
  const espera = (ms, t) => new Promise(r => setTimeout(() => r(t === token), ms));
  async function mostrar(n) {
    const t = ++token; clearTimeout(sig); i = n; const p = pasos[i];
    pantalla.innerHTML = p.h; txt.textContent = p.t; dedo.className = "tuto-dedo"; dedo.style.left = "88%"; dedo.style.top = "88%";
    txt.classList.remove("entra"); void txt.offsetWidth; txt.classList.add("entra");
    puntos.replaceChildren(...pasos.map((_, k) => el("button", { type: "button", class: k === i ? "on" : k < i ? "hecho" : "", "aria-label": "Paso " + (k + 1), onclick: () => mostrar(k) })));
    if (!(await espera(700, t))) return;
    for (const a of p.a || []) {
      const q = s => pantalla.querySelector(s);
      if (a.d) { const elx = q(a.d); if (elx) { const r1 = elx.getBoundingClientRect(), r0 = pantalla.parentNode.getBoundingClientRect();
          dedo.classList.add("visible"); dedo.style.left = (r1.left - r0.left + r1.width / 2) + "px"; dedo.style.top = (r1.top - r0.top + r1.height / 2) + "px";
          if (!(await espera(750, t))) return; dedo.classList.remove("toca"); void dedo.offsetWidth; dedo.classList.add("toca"); elx.classList.add("tocado");
          if (!(await espera(350, t))) return; } }
      if (a.c) { const elx = q(a.c[0]); if (elx) elx.classList.add(a.c[1]); if (!(await espera(450, t))) return; }
      if (a.x) { const elx = q(a.x[0]); if (elx) elx.textContent = a.x[1]; if (!(await espera(350, t))) return; }
      if (a.e) { const elx = q(a.e[0]); if (elx) { elx.classList.add("escribe"); elx.textContent = ""; for (const ch of a.e[1]) { elx.textContent += ch; if (!(await espera(110, t))) return; } elx.classList.remove("escribe"); } if (!(await espera(250, t))) return; }
      if (a.f) { const elx = q(a.f[0]); if (elx) flotar(elx, a.f[1], a.f[2]); if (!(await espera(400, t))) return; }
      if (a.w) { if (!(await espera(a.w, t))) return; }
    }
    dedo.classList.remove("visible");
    if (jugando && t === token) sig = setTimeout(() => { if (t === token && jugando) i + 1 < pasos.length ? mostrar(i + 1) : (jugando = false, pintarPlay()); }, 2600 + p.t.length * 25);
  }
  mostrar(0);
}

// ── Concurso en vivo (pantalla compartida para la reunión)
// Inspirado en las mecánicas de los concursos en vivo: cuenta regresiva, puntos por rapidez,
// rachas, distribución de respuestas, tabla de posiciones y podio final. Identidad propia.
const SIMB = [{ s: "🪷", n: "Loto", c: "#D24F76" }, { s: "☾", n: "Luna", c: "#2A3380" }, { s: "☀", n: "Sol", c: "#C98A12" }, { s: "✦", n: "Estrella", c: "#0F7C78" }];
function concurso(card) {
  const prev = ls.get("concurso", { equipos: ["Loto", "Bambú", "León", "Aurora"], n: 10, seg: 20 });
  const ins = [0, 1, 2, 3, 4, 5].map(i => el("input", { type: "text", value: prev.equipos[i] || "", placeholder: "Equipo o jugador " + (i + 1), maxlength: 24 }));
  let tema = null;
  const temaLbl = el("b", null, "Todos los temas");
  const nSel = el("select", null, [5, 10, 15, 20].map(n => el("option", { value: n, selected: n == prev.n }, n + " preguntas")));
  const segSel = el("select", null, [10, 20, 30, 45].map(n => el("option", { value: n, selected: n == prev.seg }, n + " segundos")));
  AUD.musica(); onCleanup(() => AUD.parar());
  let modo = prev.modo || "pantalla";
  const campoEq = el("div", "field", el("b", null, "Equipos o jugadores (2 a 6)"), el("div", "equipos", ins));
  const explica = el("p", "muted");
  const bEmp = el("button", { class: "btn oro" });
  const modos = el("div", "modos", [["pantalla", "📺", "Una pantalla, por equipos", "Quien facilita marca la respuesta de cada equipo."], ["pin", "📱", "Cada quien con su celular", "Los participantes entran con un PIN y responden desde su teléfono."]]
    .map(([v, ico, t, d]) => el("button", { type: "button", class: "modo", "data-v": v, onclick: () => { modo = v; pintarModo(); } }, el("span", "ico", ico), el("b", null, t), el("span", null, d))));
  function pintarModo() {
    modos.querySelectorAll(".modo").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === modo));
    campoEq.hidden = modo === "pin";
    explica.textContent = modo === "pin"
      ? "Proyecta esta pantalla. Cada participante abre la app en su celular, toca «Unirse con PIN» y responde allí. Cuanto antes responda bien, más puntos; las rachas suman un bono."
      : "Proyecta esta pantalla. Cada equipo dice su respuesta en voz alta (o levanta el símbolo) y quien facilita la marca tocando el símbolo en la fila del equipo. Cuanto antes se marque una respuesta correcta, más puntos; las rachas suman un bono.";
    bEmp.textContent = modo === "pin" ? "Crear sala con PIN" : "¡Comenzar concurso!";
  }
  card.replaceChildren(el("p", "eyebrow", "Sala de espera"), el("h2", null, "Concurso en vivo"), modos, explica, campoEq,
    el("div", "field", el("b", null, "Tema: "), temaLbl, selectorTema(t => { tema = t; temaLbl.textContent = t ? temaNombre(t) : "Todos los temas"; })),
    el("div", "row", nSel, segSel),
    el("div", "row", bEmp, botonSonido()));
  pintarModo();
  bEmp.addEventListener("click", () => {
    const eq = ins.map(i => i.value.trim()).filter(Boolean);
    if (modo === "pin") { ls.set("concurso", { ...prev, modo, n: Number(nSel.value), seg: Number(segSel.value) }); salaVivo(card, { juego: "concurso", titulo: "Concurso en vivo", ico: "🏆", modo: "normal", items: itemsVivo("concurso", tema, Number(nSel.value)), seg: Number(segSel.value), volver: () => concurso(card) }); return; }
    if (eq.length < 2) { toast("Escribe al menos dos equipos"); return; }
    ls.set("concurso", { equipos: eq, modo, n: Number(nSel.value), seg: Number(segSel.value) });
    jugar(eq, tema, Number(nSel.value), Number(segSel.value));
  });

  function jugar(nombres, tema, N, SEG) {
    AUD.parar();
    const eqs = nombres.map((n, i) => ({ n, pts: 0, racha: 0, i }));
    const qs = shuffle(B.sel.filter(q => q.a.length === 1 && (!tema || q.t == tema))).slice(0, N);
    let k = 0;
    card.classList.add("proyector");
    const intro = n => new Promise(r => { // cuenta 3-2-1
      let c = 3; const big = el("div", { style: "font-family:var(--f-d);font-size:120px;text-align:center;color:var(--oro);animation:pop .5s var(--pop)" }, "3");
      card.replaceChildren(el("p", { class: "eyebrow", style: "text-align:center" }, `Pregunta ${n} de ${qs.length}`), big);
      const t = setInterval(() => { c--; AUD.tic(); if (c <= 0) { clearInterval(t); r(); } else { big.textContent = c; big.style.animation = "none"; big.offsetWidth; big.style.animation = ""; } }, 700);
      onCleanup(() => clearInterval(t));
    });
    async function pregunta() {
      await intro(k + 1);
      const q = qs[k];
      const opciones = shuffle([{ t: q.a[0], ok: true }, ...shuffle(q.d).slice(0, 3).map(t => ({ t, ok: false }))]);
      const marcas = new Map(); // equipo -> {k, seg}
      const t0 = Date.now(); let fin = false;
      const tb = el("i", { style: "width:100%" }); const reloj = el("span", "big", String(SEG));
      const opts = el("div", "opts", opciones.map((o, j) => el("div", { class: "opt", style: `border-color:${SIMB[j].c}` }, el("span", { class: "box", style: `background:${SIMB[j].c};border-color:${SIMB[j].c};color:#fff` }, SIMB[j].s), el("span", null, o.t))));
      const filas = el("div", { style: "display:grid;gap:8px" }, eqs.map(e => {
        const fila = el("div", "row", el("span", { style: "min-width:110px;font-weight:800" }, e.n));
        SIMB.forEach((s, j) => fila.append(el("button", { class: "btn sm", style: `background:${s.c}`, "aria-label": `${e.n} responde ${s.n}`, onclick: ev => {
          if (fin || marcas.has(e.i)) return; marcas.set(e.i, { k: j, seg: (Date.now() - t0) / 1000 });
          fila.querySelectorAll("button").forEach(b => b.disabled = true); ev.currentTarget.disabled = false; ev.currentTarget.style.outline = "3px solid var(--oro-claro)";
          AUD.tic(); if (marcas.size === eqs.length) cerrar();
        } }, s.s)));
        return fila;
      }));
      card.replaceChildren(el("div", "timebar", tb), el("div", "hud", el("span", { class: "tag", "data-t": q.t }, temaNombre(q.t)), el("span", "muted", `${k + 1}/${qs.length}`), reloj),
        el("p", "qtext", q.q), opts, el("p", "hint", "Marca la respuesta de cada equipo:"), filas,
        el("button", { class: "btn linea sm", onclick: () => cerrar() }, "Cerrar respuestas"));
      AUD.musica();
      const tick = setInterval(() => { const r = SEG - (Date.now() - t0) / 1000; tb.style.width = Math.max(0, 100 * r / SEG) + "%"; reloj.textContent = Math.max(0, Math.ceil(r)); if (r <= 5 && r > 0) AUD.tic(); if (r <= 0) cerrar(); }, 250);
      onCleanup(() => clearInterval(tick));
      function cerrar() {
        if (fin) return; fin = true; clearInterval(tick); AUD.parar();
        const correcta = opciones.findIndex(o => o.ok); const cuenta = [0, 0, 0, 0]; const ganados = [];
        eqs.forEach(e => { const m = marcas.get(e.i); if (m) cuenta[m.k]++;
          if (m && m.k === correcta) { e.racha++; const p = puntosRapidez(m.seg, SEG) + bonoRacha(e.racha); e.pts += p; ganados.push([e, p]); } else e.racha = 0; });
        ganados.length ? AUD.ok() : AUD.mal(); registrar(q.t, ganados.length > 0);
        const max = Math.max(1, ...cuenta);
        card.replaceChildren(el("p", "qtext", q.q),
          el("div", { style: "display:grid;grid-template-columns:repeat(4,1fr);gap:10px;align-items:end;height:150px" }, opciones.map((o, j) =>
            el("div", { style: "display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end" },
              el("b", null, String(cuenta[j])),
              el("div", { style: `width:100%;border-radius:10px 10px 0 0;background:${SIMB[j].c};opacity:${o.ok ? 1 : .35};height:${8 + 100 * cuenta[j] / max}px;transition:height .6s var(--ease)` }),
              el("span", { style: "font-size:24px" }, SIMB[j].s + (o.ok ? " ✓" : ""))))),
          el("div", "verdict ok", el("span", "ico", SIMB[correcta].s), opciones[correcta].t),
          ganados.length ? el("p", null, ganados.map(([e, p]) => `${e.n} +${p}${e.racha > 1 ? " 🔥" + e.racha : ""}`).join(" · ")) : el("p", "muted", "Nadie acertó esta vez."),
          bloqueCita(q),
          k + 1 >= qs.length ? el("button", { class: "btn oro", onclick: tabla }, "Ver resultado final →")
            : el("button", { class: "btn oro", onclick: () => { k++; pregunta(); } }, "Siguiente pregunta →"));
      }
    }
    // Las posiciones solo se muestran al final del concurso.
    function tabla() {
      const orden = eqs.slice().sort((a, b) => b.pts - a.pts);
      card.replaceChildren(el("h2", null, "¡Resultado final!"), podio(orden), el("h3", null, "Posiciones"), carrera(orden),
        el("div", "row", el("button", { class: "btn oro", onclick: () => { card.classList.remove("proyector"); concurso(card); } }, "Nuevo concurso")));
      confeti(160); AUD.fanfarria();
    }
    pregunta();
  }
}

// Tabla animada como carrera: cada equipo avanza por su carril desde los puntos que tenía.
function carrera(orden) {
  const max = Math.max(1, ...orden.map(e => e.pts));
  const filas = orden.map((e, i) => {
    const antes = e.prev ?? 0, posAntes = e.pos ?? i; const sube = posAntes - i;
    const corredor = el("span", "corredor", el("span", "ficha", e.n.slice(0, 1).toUpperCase()));
    corredor.style.left = (100 * antes / max) + "%";
    const num = el("b", "pts-eq", antes.toLocaleString("es"));
    const fila = el("div", { class: "carril eq" + ((e.i % 4) + 1), style: `animation:rise .4s var(--ease) ${i * 90}ms both` },
      el("span", "pos", String(i + 1)), el("span", "nom", e.n + (e.racha > 1 ? ` 🔥${e.racha}` : "") + (sube > 0 ? " ▲" : sube < 0 ? " ▼" : "")),
      el("span", "pista", corredor), num);
    setTimeout(() => { corredor.style.left = (100 * e.pts / max) + "%"; corredor.classList.add("corre"); contar(num, antes, e.pts); }, 350 + i * 90);
    setTimeout(() => corredor.classList.remove("corre"), 1700 + i * 90);
    e.prev = e.pts; e.pos = i; return fila;
  });
  return el("div", "carrera", filas);
}
function contar(nodo, de, a) {
  const t0 = performance.now(), D = 1100;
  const paso = t => { const x = Math.min(1, (t - t0) / D); nodo.textContent = Math.round(de + (a - de) * (1 - Math.pow(1 - x, 3))).toLocaleString("es"); if (x < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
function podio(orden) {
  const alt = [150, 110, 80]; const pos = [1, 0, 2];
  return el("div", { style: "display:flex;justify-content:center;align-items:flex-end;gap:12px;margin:20px 0" },
    pos.filter(p => orden[p]).map(p => { const e = orden[p];
      return el("div", { style: `text-align:center;animation:rise .6s var(--ease) ${(2 - p) * 300}ms both` },
        el("div", { style: "font-size:34px" }, ["🥇", "🥈", "🥉"][p]), el("b", { style: "display:block;font-size:18px" }, e.n), el("span", "muted", e.pts.toLocaleString("es") + " pts"),
        el("div", { class: "eq eq" + ((e.i % 4) + 1), style: `height:${alt[p]}px;width:110px;margin-top:8px;display:grid;place-items:center;border-radius:14px 14px 0 0` }, el("b", null, String(p + 1))));
    }));
}

// ───────────────────────────────────────── MODO CON PIN PARA TODOS LOS JUEGOS
// Cualquier juego puede jugarse «tipo concurso»: la pantalla proyectada muestra el PIN y las preguntas;
// cada participante responde desde su celular (#unirse). El servidor (api/sala.js) mide el tiempo y puntúa.
const VIVO = {
  concurso: { modo: "normal", seg: 20, tema: true, n: 10 },
  relampago: { modo: "normal", seg: 10, tema: true, n: 15 },
  torre: { modo: "normal", seg: 20, tema: true, n: 12 },
  citas: { modo: "normal", seg: 20, tema: true, n: 10 },
  parejas: { modo: "normal", seg: 15, tema: false, n: 10 },
  cronologia: { modo: "normal", seg: 25, tema: false, n: 8 },
  capciosas: { modo: "apuesta", seg: 25, tema: true, n: 10 },
  numero: { modo: "normal", seg: 25, tema: false, n: 8 },
  palabra: { modo: "normal", seg: 30, tema: true, n: 8 },
  supervivencia: { modo: "supervivencia", seg: 15, tema: true, n: 15 },
  cofres: { modo: "cofres", seg: 20, tema: true, n: 10 },
};
const MODO_TXT = {
  apuesta: "Modo ¿Seguro?: después de elegir, cada quien apuesta. Si acierta con «¡Segurísimo!», puntos dobles; si falla, pierde 500.",
  supervivencia: "Modo Loto en pie: cada quien tiene 3 pétalos. Cada error o pregunta sin responder hace caer uno; sin pétalos, queda fuera.",
  cofres: "Modo Cofres: cada acierto abre un cofre sorpresa: puntos dobles, +500, un robo al que va primero… o un cofre vacío.",
};
const respDe = q => Array.isArray(q.a) ? q.a[0] : q.a;
function itemOpc(q, extra = {}) {
  const o = shuffle([{ t: respDe(q), ok: true }, ...shuffle(q.d).slice(0, 3).map(t => ({ t, ok: false }))]);
  return { q: { tipo: "opc", q: q.q, t: String(q.t ?? ""), p: String(q.p), opciones: o.map(x => x.t) }, sol: { correcta: o.findIndex(x => x.ok) }, cita: q, t: q.t, ...extra };
}
const itemVF = q => ({ q: { tipo: "opc", q: q.s, t: String(q.t), p: String(q.p), opciones: ["Verdadero", "Falso"] }, sol: { correcta: q.v ? 0 : 1 }, explica: q.x || "", cita: q, t: q.t });
function itemsVivo(id, tema, N) {
  const deTema = arr => arr.filter(q => !tema || q.t == tema);
  const selOk = () => deTema(B.sel.filter(q => q.a.length === 1 && q.d.length >= 3));
  const tomar = arr => shuffle(arr).slice(0, N);
  switch (id) {
    case "relampago": return tomar(deTema(B.vf)).map(itemVF);
    case "citas": return tomar(deTema(B.citas)).map(q => itemOpc({ ...q, q: "Completa la cita: «" + q.texto.replace(/\[\[.+?\]\]/, "______") + "»", a: q.palabra }, { explica: q.fuente }));
    case "capciosas": return tomar(deTema(B.capciosas)).map(q => itemOpc(q, { explica: "🪤 La trampa: " + q.trampa }));
    case "numero": return tomar(deTema(B.numeros)).map(q => ({ q: { tipo: "num", q: q.q, t: String(q.t), p: String(q.p), min: q.min, max: q.max, paso: q.paso || 1, unidad: q.unidad || "" }, sol: { valor: q.valor, tol: q.tol }, cita: q, t: q.t, num: q }));
    case "palabra": return tomar(deTema(B.citas)).map(q => ({ q: { tipo: "texto", q: "Escribe la palabra que falta: «" + q.texto.replace(/\[\[.+?\]\]/, "______") + "»", t: String(q.t), p: String(q.p),
      pista: `Empieza con «${q.palabra[0].toUpperCase()}» · ${[...q.palabra].length} letras` }, sol: { acepta: [q.palabra] }, explica: q.fuente, cita: q, t: q.t }));
    case "supervivencia": return shuffle([...shuffle(selOk()).slice(0, Math.ceil(N * .6)).map(q => itemOpc(q)), ...shuffle(deTema(B.vf)).slice(0, Math.ceil(N * .4)).map(itemVF)]).slice(0, N);
    case "parejas": {
      const pares = B.parejas.flatMap(s => s.pares.map(([a, b]) => ({ a, b, s })));
      return tomar(pares).map(x => {
        const d = [...shuffle(x.s.pares.filter(p => p[1] !== x.b).map(p => p[1])), ...shuffle(pares.filter(y => y.s !== x.s).map(y => y.b))].slice(0, 3);
        return itemOpc({ q: `${x.s.titulo}: ¿qué corresponde a «${x.a}»?`, a: x.b, d, p: x.s.p, c: x.s.pares.map(p => p.join(": ")).join(" […] ") });
      });
    }
    case "cronologia": return Array.from({ length: N }, () => {
      const ev = []; for (const e of shuffle(B.crono)) { if (!ev.some(x => x.fecha === e.fecha)) ev.push(e); if (ev.length === 4) break; }
      const orden = ev.slice().sort((a, b) => a.orden - b.orden); const reciente = Math.random() < .4;
      const sol = reciente ? orden[orden.length - 1] : orden[0];
      return { q: { tipo: "opc", q: reciente ? "¿Cuál de estos sucesos es el más reciente?" : "¿Cuál de estos sucesos ocurrió primero?", t: "", p: String(sol.p), opciones: ev.map(e => e.evento) },
        sol: { correcta: ev.indexOf(sol) }, explica: "Orden: " + orden.map(e => e.fecha).join(" → "), cita: { p: sol.p, c: orden.map(e => `${e.fecha}: ${e.evento} (pág. ${e.p})`).join(" […] ") } };
    });
    default: return tomar(selOk()).map(q => itemOpc(q)); // concurso, torre, cofres
  }
}
function configVivo(card, j) {
  const cfg = VIVO[j.id]; const prev = ls.get("vivo_" + j.id, {});
  if (ART) { card.replaceChildren(el("h2", null, "📱 " + j.t + " con PIN"), el("p", null, "El modo con PIN funciona en la versión publicada en Vercel, porque necesita el servicio de salas. En esta vista previa puedes jugar en esta pantalla."), el("button", { class: "btn oro", onclick: () => j.f(card) }, "Volver al juego")); return; }
  let tema = null; const temaLbl = el("b", null, "Todos los temas");
  const nSel = el("select", { "aria-label": "Número de preguntas" }, [5, 8, 10, 12, 15, 20].map(n => el("option", { value: n, selected: n == (prev.n || cfg.n) }, n + " preguntas")));
  const segSel = el("select", { "aria-label": "Segundos por pregunta" }, [10, 15, 20, 25, 30, 45].map(n => el("option", { value: n, selected: n == (prev.seg || cfg.seg) }, n + " segundos")));
  const bCrear = el("button", { class: "btn oro", type: "button", onclick: () => {
    const N = Number(nSel.value), SEG = Number(segSel.value); ls.set("vivo_" + j.id, { n: N, seg: SEG });
    const items = itemsVivo(j.id, tema, N);
    if (!items.length) { toast("No hay preguntas de ese tema para este juego"); return; }
    if (items.length < N) toast(`Este tema tiene ${items.length} preguntas para este juego`);
    salaVivo(card, { juego: j.id, titulo: j.t, ico: j.ico, modo: cfg.modo, items, seg: SEG, volver: () => configVivo(card, j) });
  } }, "Crear sala con PIN");
  AUD.musica(); onCleanup(() => AUD.parar());
  card.replaceChildren(el("p", "eyebrow", "Modo concurso · cada quien con su celular"), el("h2", null, j.ico + " " + j.t + " con PIN"),
    el("p", "muted", "Proyecta esta pantalla. Cada participante abre la app en su celular, toca «Unirse con PIN» (o escanea el código QR) y responde allí. Cuanto antes responda bien, más puntos; las rachas suman un bono. Las posiciones se muestran al final."),
    MODO_TXT[cfg.modo] ? el("p", "aviso-modo", MODO_TXT[cfg.modo]) : "",
    cfg.tema ? el("div", "field", el("b", null, "Tema: "), temaLbl, selectorTema(t => { tema = t; temaLbl.textContent = t ? temaNombre(t) : "Todos los temas"; })) : "",
    el("div", "row", nSel, segSel),
    el("div", "row", bCrear, el("button", { class: "btn linea", type: "button", onclick: () => { AUD.parar(); j.f(card); } }, "Jugar en esta pantalla"), botonSonido()));
}
// Anfitrión de la sala: la pantalla proyectada dirige el juego y los celulares responden.
async function salaVivo(card, cfg) {
  const { items, seg: SEG, modo } = cfg; const N = items.length;
  AUD.parar();
  if (ART) { card.replaceChildren(el("h2", null, "Modo con PIN"), el("p", null, "Este modo funciona en la versión publicada en Vercel, porque necesita el servicio de salas."), el("button", { class: "btn oro", onclick: cfg.volver }, "Volver")); return; }
  card.replaceChildren(el("p", "muted", "Creando la sala…"));
  let sala;
  try { sala = await apiSala({ accion: "crear", total: N, seg: SEG, modo, juego: cfg.titulo }); }
  catch (e) {
    card.replaceChildren(el("h2", null, "No se pudo crear la sala"),
      el("p", null, e.codigo === "sin_servicio" ? "Falta conectar la base de datos de salas en Vercel (Upstash for Redis). El README explica cómo hacerlo en dos minutos." : "Revisa la conexión a internet e inténtalo de nuevo."),
      el("button", { class: "btn oro", onclick: cfg.volver }, "Volver"));
    return;
  }
  const { pin, token } = sala; const host = b => apiSala({ ...b, pin, token });
  const jug = new Map(); // id -> {n, pts, racha, vidas, i, prev, pos}
  let poll = null; const parar = () => { clearInterval(poll); poll = null; }; onCleanup(parar);
  const vivos = () => [...jug.values()].filter(j => modo !== "supervivencia" || (j.vidas ?? 3) > 0).length;
  card.classList.add("proyector");
  const PTS_T = [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 100000];
  const T = cfg.juego === "torre" ? escenaTorre(N, PTS_T) : ""; let piso = 0;
  // Sala de espera
  const lista = el("div", "burbujas"); const cuenta = el("b", null, "0");
  const bIni = el("button", { class: "btn oro", disabled: true, onclick: () => { parar(); AUD.parar(); ronda(0); } }, "Empezar");
  const enlace = location.origin + location.pathname.replace(/index\.html$/, "") + "#unirse";
  card.replaceChildren(el("p", "eyebrow", "Sala abierta · " + cfg.ico + " " + cfg.titulo), el("h2", null, "Únete desde tu celular"),
    el("div", "sala-pin", el("div", null, el("span", "muted", "Entra en"), el("b", { class: "enlace" }, enlace.replace(/^https?:\/\//, "")), el("span", "muted", "y escribe el PIN:")),
      el("div", "pin-grande", pin.slice(0, 3) + " " + pin.slice(3)),
      codigoQR(enlace + "-" + pin, "o escanea con la cámara")),
    MODO_TXT[modo] ? el("p", "aviso-modo", MODO_TXT[modo]) : "",
    el("p", null, cuenta, " participantes conectados"), lista, el("div", "row", bIni, botonSonido()));
  AUD.musica();
  const panel = async () => {
    try {
      const r = await host({ accion: "panel" });
      r.jugadores.forEach(j => { if (!jug.has(j.id)) { jug.set(j.id, { n: j.n, pts: 0, racha: 0, vidas: 3, i: jug.size }); lista.append(el("span", "burbuja eq" + ((jug.size - 1) % 4 + 1), j.n)); AUD.tic(); } });
      cuenta.textContent = jug.size; bIni.disabled = jug.size === 0; bIni.textContent = jug.size ? `Empezar con ${jug.size} participante${jug.size > 1 ? "s" : ""}` : "Esperando participantes…";
      return r;
    } catch { return null; }
  };
  panel(); poll = setInterval(panel, 1500);

  function vistaPregunta(q) {
    if (q.tipo === "num") { const R = reglaNum({ ...q, valor: q.min, tol: 0 });
      return el("div", null, el("p", "qtext", q.q), el("div", "diana", R.regla), el("p", "hint", `Respondan con un número entre ${fmtN(q.min)} y ${fmtN(q.max)}${q.unidad ? " (" + q.unidad + ")" : ""}.`)); }
    if (q.tipo === "texto") return el("div", null, el("p", "qtext", q.q), el("p", "pista-vivo", "💡 " + q.pista));
    const vf = q.opciones.length === 2;
    return el("div", null, el("p", "qtext", q.q), el("div", "opts sala-opts" + (vf ? " vf2" : ""), q.opciones.map((t, j) => { const c = vf ? (j ? "#C2413A" : "#2E9E5B") : SIMB[j].c;
      return el("div", { class: "opt", style: `border-color:${c}` }, el("span", { class: "box", style: `background:${c};border-color:${c};color:#fff` }, vf ? (j ? "✗" : "✓") : SIMB[j].s), el("span", null, t)); })));
  }
  function vistaResultado(it, est) {
    const q = it.q;
    if (q.tipo === "num") {
      const R = reglaNum({ ...q, valor: est.valor, tol: est.tol });
      (est.valores || []).forEach((v, i) => R.regla.append(el("span", { class: "punto-r", style: `left:${R.pct(v)}%;animation-delay:${i * 40}ms` })));
      setTimeout(() => R.blanco(), 400);
      const prom = est.valores && est.valores.length ? Math.round(est.valores.reduce((a, b) => a + b, 0) / est.valores.length) : "";
      return el("div", null, el("div", "diana", R.regla), el("div", "verdict ok", el("span", "ico", "🎯"), `${fmtN(est.valor)}${q.unidad ? " " + q.unidad : ""}`),
        prom != null ? el("p", "muted", `Promedio del grupo: ${fmtN(prom)}`) : "");
    }
    if (q.tipo === "texto") return el("div", "verdict ok", el("span", "ico", "✍️"), "La palabra justa: «" + (est.acepta || [])[0] + "»");
    const vf = q.opciones.length === 2; const max = Math.max(1, ...(est.dist || [0]));
    return el("div", null, el("div", { class: "dist", style: `grid-template-columns:repeat(${q.opciones.length},1fr)` }, q.opciones.map((o, j) => { const c = vf ? (j ? "#C2413A" : "#2E9E5B") : SIMB[j].c; const ok = j === est.correcta;
      return el("div", "col", el("b", null, String(est.dist[j])), el("div", { class: "barra", style: `background:${c};opacity:${ok ? 1 : .35};--h:${8 + 100 * est.dist[j] / max}px` }),
        el("span", { style: "font-size:24px" }, (vf ? (j ? "✗ Falso" : "✓ Verdadero") : SIMB[j].s) + (ok ? " ✓" : ""))); })),
      el("div", "verdict ok", el("span", "ico", vf ? (est.correcta ? "✗" : "✓") : SIMB[est.correcta].s), q.opciones[est.correcta]));
  }
  function resumenModo(est) {
    const g = Object.values(est.gan || {});
    if (modo === "apuesta") { const s = g.filter(x => x.seguro); return s.length ? el("p", "modo-res", `🔒 ${s.length} apostaron «¡Segurísimo!»: ${s.filter(x => x.ok).length} ganaron puntos dobles y ${s.filter(x => !x.ok).length} cayeron en la trampa.`) : ""; }
    if (modo === "cofres") { const c = { doble: 0, bono: 0, robo: 0, vacio: 0 }; g.forEach(x => x.efecto && c[x.efecto]++);
      return g.some(x => x.efecto) ? el("div", "modo-res cofres-res", el("span", null, "💎 Cofres abiertos:"), el("span", null, `×2 ${c.doble}`), el("span", null, `+500 ${c.bono}`), el("span", null, `💰 robos ${c.robo}`), el("span", null, `🕸️ vacíos ${c.vacio}`)) : ""; }
    if (modo === "supervivencia") { const cayeron = g.filter(x => x.pierde && x.vidas === 0).length;
      return el("p", "modo-res", `🪷 Siguen en pie ${est.vivos} de ${est.jugadores}` + (cayeron ? ` · ${cayeron} se quedaron sin pétalos` : "")); }
    return null;
  }
  async function ronda(k) {
    const it = items[k]; const q = it.q;
    const big = el("div", "cuenta-big", "3");
    card.replaceChildren(el("p", { class: "eyebrow", style: "text-align:center" }, `Pregunta ${k + 1} de ${N}`), big);
    for (const n of [2, 1]) { await new Promise(r => setTimeout(r, 700)); AUD.tic(); big.textContent = n; big.style.animation = "none"; big.offsetWidth; big.style.animation = ""; }
    await new Promise(r => setTimeout(r, 700));
    try { await host({ accion: "pregunta", k, q, sol: it.sol, explica: it.explica || "" }); }
    catch { toast("Problema de conexión; reintentando…"); setTimeout(() => ronda(k), 1500); return; }
    const t0 = Date.now(); let cerrada = false;
    const tb = el("i", { style: "width:100%" }); const reloj = el("span", "big", String(SEG)); const resp = el("b", null, "0");
    card.replaceChildren(el("div", "timebar", tb), el("div", "hud", it.t ? el("span", { class: "tag", "data-t": it.t }, temaNombre(it.t)) : el("span", "muted", cfg.ico + " " + cfg.titulo), el("span", "muted", `${k + 1}/${N}`), reloj),
      vistaPregunta(q), el("p", "respondieron", resp, ` de ${vivos()} respondieron`),
      el("button", { class: "btn linea sm", onclick: () => cerrar() }, "Cerrar respuestas"));
    AUD.musica();
    const tick = setInterval(() => { const r = SEG - (Date.now() - t0) / 1000; tb.style.width = Math.max(0, 100 * r / SEG) + "%"; reloj.textContent = Math.max(0, Math.ceil(r)); if (r <= 5 && r > 0) AUD.tic(); if (r <= -0.8) cerrar(); }, 250);
    onCleanup(() => clearInterval(tick));
    poll = setInterval(async () => { const r = await panel(); if (r) { if (resp.textContent !== String(r.respuestas)) { resp.textContent = r.respuestas; resp.classList.remove("late"); resp.offsetWidth; resp.classList.add("late"); } if (r.respuestas >= vivos() && vivos()) cerrar(); } }, 1000);
    async function cerrar() {
      if (cerrada) return; cerrada = true; clearInterval(tick); parar(); AUD.parar();
      let est; try { est = await host({ accion: "cerrar" }); } catch { cerrada = false; toast("Problema de conexión; reintentando…"); setTimeout(cerrar, 1200); return; }
      Object.entries(est.gan || {}).forEach(([id, g]) => { const j = jug.get(id); if (j) { j.pts = g.pts; j.racha = g.racha; j.vidas = g.vidas; } });
      const aciertos = est.aciertos ?? Object.values(est.gan || {}).filter(g => g.ok).length;
      aciertos ? AUD.ok() : AUD.mal(); if (it.t) registrar(it.t, aciertos > 0);
      const fin = k + 1 >= N || (modo === "supervivencia" && est.vivos === 0);
      let escena = null;
      if (T) { const sube = est.jugadores && aciertos * 2 >= est.jugadores; escena = el("div", "torre-vivo", T.esc, el("p", "muted", sube ? "¡La mitad o más acertó: el grupo sube un piso!" : "Menos de la mitad acertó: el grupo se queda en este piso."));
        if (sube) { piso++; setTimeout(() => T.ir(piso, piso >= N ? "salta" : "sube"), 300); } }
      card.replaceChildren(el("p", "qtext", q.q), vistaResultado(it, est), escena || "",
        el("p", null, `${aciertos} de ${est.jugadores} acertaron.`), resumenModo(est) || "",
        it.explica ? el("p", "hint explica", it.explica) : "",
        it.cita ? bloqueCita(it.cita) : "",
        el("button", { class: "btn oro", onclick: () => fin ? final() : ronda(k + 1) }, fin ? "Ver resultado final →" : "Siguiente pregunta →"));
    }
  }
  // Las posiciones solo se muestran al final.
  async function final() {
    let est; try { est = await host({ accion: "fin" }); } catch { est = null; }
    const conV = t => modo === "supervivencia" ? t.n + " " + ("🪷".repeat(t.vidas ?? 0) || "🥀") : t.n;
    const orden = est ? est.tabla.map(t => ({ i: 0, ...jug.get(t.id), n: conV(t), pts: t.pts })) : [...jug.values()].sort((a, b) => b.pts - a.pts).slice(0, 8);
    card.replaceChildren(el("h2", null, "¡Resultado final!"), el("p", "muted", cfg.ico + " " + cfg.titulo), podio(orden), el("h3", null, "Posiciones"), carrera(orden),
      jug.size > 8 ? el("p", "muted", `Mostrando los 8 primeros de ${jug.size}.`) : "",
      el("div", "row", el("button", { class: "btn oro", onclick: () => { card.classList.remove("proyector"); cfg.volver(); } }, "Jugar otra vez"), el("a", { class: "btn linea", href: "#juegos" }, "Otros juegos")));
    confeti(160); AUD.fanfarria();
  }
}

// ───────────────────────────────────────── UNIRSE CON PIN (celular del participante)
async function apiSala(cuerpo) {
  let r, j;
  try { r = await fetch("api/sala", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }); j = await r.json(); }
  catch { throw Object.assign(new Error("red"), { codigo: "red" }); }
  if (!r.ok) throw Object.assign(new Error(j.error || "error"), { codigo: j.error, status: r.status });
  return j;
}
function unirse(sub) {
  document.body.classList.add("modo-sala"); onCleanup(() => document.body.classList.remove("modo-sala"));
  const wrap = el("div", "wrap narrow sala-jug"); app.append(wrap);
  const card = el("section", "card"); wrap.append(card);
  if (ART) { card.append(el("h2", null, "Unirse con PIN"), el("p", null, "El modo con PIN funciona en la versión publicada en Vercel.")); return; }
  // Solo se retoma la sala guardada si el enlace trae ese mismo PIN y es reciente; si no, se pide el PIN
  // (así un celular nunca se queda en una sala vieja cuando quien facilita crea otra).
  let guardado = ls.get("sala_jug", null);
  if (guardado && (!guardado.t || Date.now() - guardado.t > 3 * 3600e3)) { ls.set("sala_jug", null); guardado = null; }
  if (guardado && sub && sub === guardado.pin) return jugarSala(guardado);
  if (guardado && sub && sub !== guardado.pin) { ls.set("sala_jug", null); guardado = null; }
  formulario();

  function formulario(msg) {
    const pinIn = el("input", { type: "text", inputmode: "numeric", autocomplete: "off", maxlength: 7, placeholder: "PIN de la sala", value: sub || "", class: "pin-in", "aria-label": "PIN de la sala" });
    const nomIn = el("input", { type: "text", maxlength: 24, placeholder: "Tu nombre", value: ls.get("nombre", ""), "aria-label": "Tu nombre" });
    const bOk = el("button", { class: "btn oro", type: "submit" }, "¡Entrar!");
    const f = el("form", "unirse-form", el("div", { class: "loto-sala", html: ICO.loto }), el("h2", null, "Unirse al juego"),
      msg ? el("p", "aviso", msg) : null, pinIn, nomIn, bOk, el("p", "hint", "El PIN aparece en la pantalla de la reunión."),
      guardado ? el("button", { class: "btn linea sm", type: "button", onclick: () => jugarSala(guardado) }, `Volver a mi sala (PIN ${guardado.pin})`) : null);
    f.addEventListener("submit", async ev => {
      ev.preventDefault();
      const pin = pinIn.value.replace(/\D/g, ""), nombre = nomIn.value.trim();
      if (pin.length !== 6) { toast("El PIN tiene 6 números"); pinIn.focus(); return; }
      if (!nombre) { toast("Escribe tu nombre"); nomIn.focus(); return; }
      bOk.disabled = true; bOk.textContent = "Entrando…";
      try {
        const r = await apiSala({ accion: "unirse", pin, nombre });
        ls.set("nombre", nombre); const s = { pin, id: r.id, n: r.nombre, t: Date.now() }; ls.set("sala_jug", s); jugarSala(s);
      } catch (e) {
        bOk.disabled = false; bOk.textContent = "¡Entrar!";
        toast({ sala: "No hay ninguna sala con ese PIN", terminada: "Ese concurso ya terminó", llena: "La sala está llena", sin_servicio: "El modo con PIN aún no está activado", red: "Sin conexión. Inténtalo de nuevo" }[e.codigo] || "No se pudo entrar");
      }
    });
    card.replaceChildren(f);
  }

  function jugarSala(s) {
    let vista = "", desfase = 0, respondida = -1, eleg = null, timer = null, vivo = true, fallos = 0, misVidas = 3, modo = "normal", juego = "", tipoP = null;
    onCleanup(() => { vivo = false; clearTimeout(timer); });
    const salir = () => { ls.set("sala_jug", null); guardado = null; vivo = false; clearTimeout(timer); formulario(); };
    const cab = () => el("div", "sala-cab", el("span", null, "👤 ", el("b", null, s.n)),
      modo === "supervivencia" ? el("span", { class: "vidas-cab", "aria-label": misVidas + " pétalos" }, "🪷".repeat(misVidas) + "🥀".repeat(3 - misVidas)) : "",
      el("span", "muted", "PIN " + s.pin));
    async function ciclo() {
      if (!vivo) return;
      try {
        const r = await fetch("api/sala?pin=" + s.pin, { cache: "no-store" }); const d = await r.json();
        fallos = 0; desfase = d.ahora - Date.now(); pintar(d.e);
      } catch { if (++fallos === 3) toast("Reconectando…"); }
      if (vivo) timer = setTimeout(ciclo, tipoP ? (tipoP === "pregunta" || tipoP === "pulsador" ? 350 : 800) : vista.startsWith("pregunta") ? 900 : 1500);
    }
    function pintar(e) {
      if (!e) { vivo = false; ls.set("sala_jug", null); guardado = null; sub = ""; formulario("Esa sala ya terminó. Escribe el PIN nuevo que aparece en la pantalla."); return; }
      if (e.tipo === "pulsador") { tipoP = e.fase; return pintarP(e); }
      modo = e.modo || "normal"; juego = e.juego || "";
      const clave = e.fase + ":" + (e.k ?? "");
      if (e.fase === "pregunta" && respondida === e.k) { if (vista !== clave + ":env") { vista = clave + ":env"; enviada(e); } return; }
      if (clave === vista) return; vista = clave;
      if (e.fase === "lobby") card.replaceChildren(cab(), el("div", { class: "loto-sala late", html: ICO.loto }), el("h2", null, "¡Estás dentro!"),
        juego ? el("p", "sala-juego", juego) : "", MODO_TXT[modo] ? el("p", "aviso-modo", MODO_TXT[modo]) : "",
        el("p", null, "Mira la pantalla de la reunión. El juego empezará pronto."), el("button", { class: "btn linea sm", onclick: salir }, "Salir"));
      else if (e.fase === "pregunta") pregunta(e);
      else if (e.fase === "resultado") resultado(e);
      else if (e.fase === "fin") final(e);
    }
    // ── Botón rojo (juego por equipos): el celular elige equipo y tiene el pulsador.
    function pintarP(e) {
      const clave = "p:" + e.v + ":" + (s.eq ?? "x") + ":" + e.fase;
      if (clave === vista) return; vista = clave;
      if (s.eq == null || s.eq >= (e.equipos || []).length || !e.equipos[s.eq]) return elegirEquipo(e);
      const col = EQ_COL[s.eq], miNom = e.equipos[s.eq];
      const cabP = el("div", "sala-cab", el("span", null, "👤 ", el("b", null, s.n)), el("span", { class: "eq-chip", style: `--c:${col}` }, miNom), el("span", "muted", "PIN " + s.pin));
      const juega = (e.activos || []).includes(s.eq) || (e.marcador && e.marcador[s.eq] != null);
      const misPts = e.marcador && e.marcador[s.eq] != null ? el("p", "sala-puesto", el("span", null, `Tu equipo lleva ${e.marcador[s.eq]} pts`)) : "";
      const nomEq = i => e.equipos[i] || "";
      if (e.fase === "lobby") return card.replaceChildren(cabP, el("div", { class: "eq-grande", style: `--c:${col}` }, miNom), el("h2", null, "¡Estás en tu equipo!"),
        el("p", null, "Mira la pantalla. Cuando el moderador abra los pulsadores, ¡pulsa el botón rojo lo más rápido que puedas!"),
        el("button", { class: "btn linea sm", type: "button", onclick: () => { s.eq = null; vista = ""; elegirEquipo(e); } }, "Cambiar de equipo"));
      if (e.fase === "llave") {
        const vs = e.siguiente; const mio = vs && vs.includes(s.eq);
        return card.replaceChildren(cabP, el("p", "eyebrow", "Torneo · " + (e.ronda || "")),
          e.gano != null ? el("h2", null, e.gano === s.eq ? "¡Tu equipo avanza! 🎉" : `¡${nomEq(e.gano)} avanza!`) : "",
          vs ? el("div", "versus chico", el("span", { class: "vs-eq", style: `--c:${EQ_COL[vs[0]]}` }, nomEq(vs[0])), el("b", null, "VS"), el("span", { class: "vs-eq", style: `--c:${EQ_COL[vs[1]]}` }, nomEq(vs[1]))) : "",
          vs ? el("p", null, mio ? "¡Tu equipo juega este enfrentamiento! Prepárate." : "Tu equipo no juega este enfrentamiento: anima desde tu asiento.") : el("p", "muted", "Mira las llaves en la pantalla."));
      }
      if (e.fase === "fin") {
        vivo = false; ls.set("sala_jug", null);
        const gane = e.ganador === s.eq && !e.empate; if (gane) { confeti(140); AUD.fanfarria(); }
        return card.replaceChildren(cabP, el("div", "sala-sim", gane ? "🏆" : "🪷"), el("h2", null, gane ? (e.torneo ? "¡Tu equipo es el campeón!" : "¡Tu equipo ganó!") : `Ganó ${nomEq(e.ganador)}`), misPts,
          el("p", "muted", "Gracias por participar. Repasen juntos las respuestas en el folleto."),
          el("div", "row", el("a", { class: "btn oro", href: "#juegos" }, "Ver los juegos"), el("button", { class: "btn linea", onclick: salir }, "Otra sala")));
      }
      const bonus = e.bonus ? el("div", "bonus-banner chico", "⭐ PREGUNTA BONUS ⭐") : "";
      const qTxt = el("p", "qtext sala-q", e.q || "");
      if (!juega) return card.replaceChildren(cabP, bonus, qTxt, el("p", "muted", "Tu equipo no juega este enfrentamiento. ¡Mira la pantalla y piensa la respuesta!"));
      if (e.fase === "pregunta") return card.replaceChildren(cabP, el("p", "eyebrow", e.titulo || ""), bonus, qTxt,
        el("button", { class: "boton-rojo espera", type: "button", disabled: true }, el("span", "cara"), el("b", null, "Espera…")), el("p", "muted", "El moderador está leyendo la pregunta."), misPts);
      if (e.fase === "pulsador") {
        if (!(e.activos || []).includes(s.eq)) return card.replaceChildren(cabP, bonus, qTxt, el("p", "muted", "Tu equipo ya respondió esta pregunta. Los demás pueden rebotar."), misPts);
        const bot = el("button", { class: "boton-rojo listo", type: "button", style: `--c:#D42A2A` }, el("span", "cara"), el("b", null, "¡PULSA!"));
        const msg = el("p", "muted", "El primero que pulse responde por su equipo.");
        bot.addEventListener("pointerdown", async ev => {
          ev.preventDefault(); if (bot.disabled) return; bot.disabled = true; bot.classList.remove("listo"); bot.classList.add("pulsado"); AUD.timbre(); if (navigator.vibrate) navigator.vibrate(90);
          try { const r = await apiSala({ accion: "pulsar", pin: s.pin, id: s.id, v: e.v }); msg.textContent = r.primero ? "¡Llegaste primero! ⚡" : "Alguien llegó antes…"; if (r.primero) msg.className = "combo pop"; }
          catch (err) { msg.textContent = err.codigo === "tarde" ? "Llegaste tarde" : "No se pudo enviar"; }
        });
        return card.replaceChildren(cabP, bonus, qTxt, bot, msg);
      }
      if (e.fase === "turno") {
        const mio = e.eq === s.eq; if (mio) { AUD.ok(); if (navigator.vibrate) navigator.vibrate([60, 40, 60]); }
        return card.replaceChildren(cabP, bonus, qTxt, el("div", { class: "eq-grande turno", style: `--c:${EQ_COL[e.eq]}` }, mio ? "¡Responde tu equipo!" : "Responde " + nomEq(e.eq)),
          e.quien ? el("p", "muted", `${e.quien} pulsó primero`) : "", misPts);
      }
      if (e.fase === "resultado" || e.fase === "respuesta") {
        const mio = e.eq === s.eq;
        const t = e.fase === "resultado" ? (mio ? `Incorrecta: ${e.pts} pts. Los otros equipos pueden rebotar.` : `${nomEq(e.eq)} falló. ¡Prepárate para rebotar!`)
          : e.ok ? (mio ? `¡Correcta! +${e.pts}` : `${nomEq(e.eq)} acertó (+${e.pts})`) : (mio && e.pts ? `Incorrecta: ${e.pts} pts` : "Nadie acertó esta vez");
        if (mio) (e.ok ? AUD.ok : AUD.mal)();
        return card.replaceChildren(cabP, bonus, el("div", "sala-res " + (mio && e.ok ? "bien" : mio ? "mal" : ""), el("h2", null, t),
          e.respuesta ? el("p", null, "Respuesta: ", el("b", null, e.respuesta)) : ""), misPts);
      }
    }
    function elegirEquipo(e) {
      vista = "elegir";
      card.replaceChildren(el("div", "sala-cab", el("span", null, "👤 ", el("b", null, s.n)), el("span", "muted", "PIN " + s.pin)), el("h2", null, "Elige tu equipo"),
        el("div", "elegir-eq", (e.equipos || []).map((n, i) => n ? el("button", { class: "sala-btn", type: "button", style: `--c:${EQ_COL[i]}`, onclick: async ev => {
          ev.currentTarget.disabled = true;
          try { await apiSala({ accion: "equipo", pin: s.pin, id: s.id, eq: i }); s.eq = i; ls.set("sala_jug", s); vista = ""; AUD.ok(); }
          catch { toast("No se pudo elegir; inténtalo otra vez"); ev.currentTarget.disabled = false; }
        } }, el("span", "sim", "🔴"), el("span", null, n)) : "")));
    }
    const colorOp = (e, j) => e.q.opciones.length === 2 ? (j ? "#C2413A" : "#2E9E5B") : SIMB[j].c;
    const simOp = (e, j) => e.q.opciones.length === 2 ? (j ? "✗" : "✓") : SIMB[j].s;
    function pregunta(e) {
      eleg = null;
      if (modo === "supervivencia" && misVidas <= 0) {
        card.replaceChildren(cab(), el("div", "sala-sim", "🥀"), el("h2", null, "Te quedaste sin pétalos"), el("p", "muted", "Sigue la pregunta en la pantalla y comenta con el grupo. ¡En la próxima llegarás más lejos!"));
        return;
      }
      const tb = el("i", { style: "width:100%" }); const tipo = e.q.tipo || "opc"; let cuerpo;
      if (tipo === "num") {
        const q = e.q, paso = q.paso || 1, mid = Math.round((q.min + q.max) / 2 / paso) * paso;
        const out = el("b", "num-out", fmtN(mid));
        const rng = el("input", { type: "range", min: q.min, max: q.max, step: paso, value: mid, "aria-label": "Tu respuesta" });
        const num = el("input", { type: "number", min: q.min, max: q.max, step: paso, value: mid, class: "num-in", inputmode: "numeric", "aria-label": "Tu respuesta en número" });
        rng.addEventListener("input", () => { num.value = rng.value; out.textContent = fmtN(+rng.value); });
        num.addEventListener("input", () => { if (num.value !== "") { rng.value = num.value; out.textContent = fmtN(+num.value); } });
        cuerpo = el("div", "sala-num", el("div", null, out, q.unidad ? el("span", "muted", " " + q.unidad) : ""), rng,
          el("div", "row", num, el("button", { class: "btn oro", type: "button", onclick: () => { const v = Number(num.value); if (!Number.isFinite(v) || num.value === "") { toast("Escribe un número"); return; } responder(e, { v: Math.max(q.min, Math.min(q.max, v)) }); } }, "🎯 Enviar")));
      } else if (tipo === "texto") {
        const inp = el("input", { type: "text", class: "palabra-in", autocomplete: "off", autocapitalize: "off", spellcheck: "false", maxlength: 40, placeholder: "La palabra que falta", "aria-label": "La palabra que falta" });
        const f = el("form", "sala-texto", el("p", "pista-vivo", "💡 " + e.q.pista), inp, el("button", { class: "btn oro", type: "submit" }, "✍️ Enviar"));
        f.addEventListener("submit", ev => { ev.preventDefault(); const t = inp.value.trim(); if (!t) { inp.focus(); return; } responder(e, { txt: t }); });
        cuerpo = f; setTimeout(() => inp.focus(), 60);
      } else {
        const botones = e.q.opciones.map((t, j) => el("button", { class: "sala-btn", type: "button", style: `--c:${colorOp(e, j)}`, onclick: () => modo === "apuesta" ? apostar(e, j) : responder(e, { o: j }) },
          el("span", "sim", simOp(e, j)), el("span", null, t)));
        cuerpo = el("div", "sala-btns", botones);
      }
      card.replaceChildren(cab(), el("div", "timebar", tb), el("p", "eyebrow", `Pregunta ${e.k + 1} de ${e.total}`), el("p", "qtext sala-q", e.q.q), cuerpo);
      const fin = e.inicio + e.seg * 1000;
      const anima = () => { if (!tb.isConnected) return; const r = (fin - (Date.now() + desfase)) / (e.seg * 1000); tb.style.width = Math.max(0, 100 * r) + "%"; if (r > 0) requestAnimationFrame(anima); };
      anima();
    }
    function apostar(e, j) { // modo ¿Seguro?: tras elegir, cada quien apuesta
      card.querySelectorAll(".sala-btn").forEach((b, i) => { b.classList.toggle("elegido", i === j); b.classList.toggle("atenuado", i !== j); });
      let ap = card.querySelector(".sala-apuesta"); if (ap) ap.remove();
      ap = el("div", "sala-apuesta", el("b", null, "¿Seguro?"),
        el("button", { class: "btn oro", type: "button", onclick: () => responder(e, { o: j, seguro: true }) }, "🔒 ¡Segurísimo! (doble o −500)"),
        el("button", { class: "btn linea", type: "button", onclick: () => responder(e, { o: j, seguro: false }) }, "🤔 Creo que sí"));
      card.append(ap); AUD.tic(); ap.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    async function responder(e, datos) {
      if (respondida === e.k) return; respondida = e.k; eleg = datos; AUD.tic();
      card.querySelectorAll("button, input").forEach(b => b.disabled = true);
      try { await apiSala({ accion: "responder", pin: s.pin, id: s.id, k: e.k, ...datos }); vista = ""; }
      catch (err) {
        if (err.codigo === "tarde" || err.codigo === "eliminado") { eleg = null; vista = ""; toast(err.codigo === "tarde" ? "Se acabó el tiempo" : "Ya no tienes pétalos"); return; }
        respondida = -1; vista = ""; toast("No se pudo enviar; inténtalo otra vez");
      }
    }
    function enviada(e) {
      if (!eleg) { card.replaceChildren(cab(), el("div", "sala-sim", "⏱"), el("h2", null, "Se acabó el tiempo"), el("p", "muted", "Espera el resultado en la pantalla…")); return; }
      const tipo = e.q.tipo || "opc";
      const sim = tipo === "num" ? el("div", "sala-sim late num", fmtN(eleg.v)) : tipo === "texto" ? el("div", "sala-sim late txt", "«" + eleg.txt + "»")
        : el("div", { class: "sala-sim late", style: `--c:${colorOp(e, eleg.o)}` }, simOp(e, eleg.o));
      card.replaceChildren(cab(), sim, el("h2", null, "¡Respuesta enviada!"),
        eleg.seguro ? el("p", "combo", "🔒 Apostaste: ¡Segurísimo!") : "", el("p", "muted", "Espera a que se cierre la pregunta…"));
    }
    const EFECTO = { doble: "×2", bono: "+500", robo: "💰", vacio: "🕸️" };
    function resultado(e) {
      const g = e.gan && e.gan[s.id];
      if (!g) { card.replaceChildren(cab(), el("h2", null, "Entraste a mitad de pregunta"), el("p", null, "Prepárate para la siguiente.")); return; }
      if (g.vidas != null) misVidas = g.vidas;
      const tipo = e.q.tipo || "opc";
      const sol = tipo === "num" ? `${fmtN(e.valor)}${e.q.unidad ? " " + e.q.unidad : ""}` : tipo === "texto" ? "«" + (e.acepta || [])[0] + "»" : simOp(e, e.correcta) + " " + e.q.opciones[e.correcta];
      const cerca = tipo === "num" && !g.ok && g.gana > 0;
      if (g.ok) { AUD.ok(); confeti(40); } else if (!g.eliminado) AUD.mal();
      const titulo = g.eliminado ? "Sigues mirando 🥀" : g.ok ? "¡Correcto!" : cerca ? "¡Cerca!" : g.respondio ? "Esta vez no" : "No respondiste a tiempo";
      const extras = [];
      const txtGana = g.gana ? (g.gana > 0 ? "+" : "") + g.gana.toLocaleString("es") : "";
      const ganaEl = g.gana || g.efecto ? el("p", "gana" + (g.gana < 0 ? " neg" : ""), g.efecto ? "+ ? 💎" : txtGana) : "";
      if (tipo === "num" && g.respondio && g.err != null) extras.push(el("p", null, g.err === 0 ? "¡Justo en el centro! 🎯" : `Respondiste ${fmtN(g.v)}: te desviaste por ${fmtN(g.err)}.`));
      if (g.seguro) extras.push(el("p", "combo " + (g.ok ? "" : "mal"), g.ok ? "🔒 ¡Apuesta ganada: puntos dobles!" : "🔒 Apuesta perdida: −500"));
      if (g.pierde) extras.push(el("p", "combo mal", misVidas > 0 ? `🥀 Cayó un pétalo. Te quedan ${misVidas}.` : "🥀 Te quedaste sin pétalos."));
      if (g.robado) extras.push(el("p", "combo mal", `😱 ${g.robado.por} te robó ${g.robado.robo.toLocaleString("es")} pts de un cofre`));
      card.replaceChildren(cab(),
        el("div", "sala-res " + (g.ok || cerca ? "bien" : "mal"), el("span", "ico", g.ok ? "✓" : cerca ? "↔" : "✗"), el("h2", null, titulo),
          ganaEl,
          g.ok ? null : el("p", null, "La respuesta era: ", el("b", null, sol)),
          g.racha > 1 ? el("p", "combo pop", "🔥 Racha de " + g.racha) : "", ...extras),
        g.efecto ? el("div", "sala-cofre", el("b", null, "💎 ¡Ganaste un cofre! Elige uno:"), cofresElige(() => {
          const txt = { doble: "×2", bono: "+500", robo: "💰 +" + (g.robo || 0), vacio: "Vacío" }[g.efecto];
          setTimeout(() => { if (ganaEl) { ganaEl.textContent = txtGana; ganaEl.classList.add("pop"); } }, 500);
          setTimeout(() => toast({ doble: "¡Puntos dobles en esta pregunta!", bono: "¡+500 puntos!", robo: `¡Le robaste ${(g.robo || 0).toLocaleString("es")} pts a ${g.a}!`, vacio: "Cofre vacío… ¡a la próxima!" }[g.efecto]), 400);
          return { mio: txt, otros: null }; })) : "",
        e.explica ? el("p", "hint", e.explica) : "",
        el("div", "sala-puesto", el("span", null, `Llevas ${g.pts.toLocaleString("es")} pts`), el("span", "muted", "Las posiciones se verán al final")));
    }
    function final(e) {
      const g = e.gan && e.gan[s.id]; vivo = false; ls.set("sala_jug", null);
      if (g && g.puesto <= 3) { confeti(140); AUD.fanfarria(); }
      const vid = t => modo === "supervivencia" ? " " + ("🪷".repeat(t.vidas ?? 0) || "🥀") : "";
      card.replaceChildren(cab(), el("h2", null, "¡Fin del juego!"), juego ? el("p", "sala-juego", juego) : "",
        g ? el("div", "sala-puesto final", el("span", "medalla", ["🥇", "🥈", "🥉"][g.puesto - 1] || "🪷"), el("b", null, g.puesto + "º"), el("span", null, `de ${e.jugadores} · ${g.pts.toLocaleString("es")} pts`)) : "",
        el("ol", "sala-top", e.tabla.slice(0, 5).map(t => el("li", t.id === s.id ? "yo" : "", el("span", null, t.n + vid(t)), el("b", null, t.pts.toLocaleString("es"))))),
        el("p", "muted", "Gracias por participar. Repasa las respuestas en el folleto."),
        el("div", "row", el("a", { class: "btn oro", href: "#juegos" }, "Ver los juegos"), el("button", { class: "btn linea", onclick: salir }, "Otra sala")));
    }
    card.replaceChildren(cab(), el("p", "muted", "Conectando…"));
    ciclo();
  }
}

// ───────────────────────────────────────── SENDEROS DE ORO DE LA NUEVA REVOLUCIÓN HUMANA
// Cada orientación (págs. 40-60) se estudia en cuatro pasos inspirados en el ciclo de aprendizaje
// experiencial: Leer (la experiencia del texto), Comprender (qué dice), Analizar (preguntas socráticas,
// a solas o con «pensar, en parejas, compartir») y Aplicar (conclusión personal y colectiva + determinación).
// Lo que cada persona escribe se guarda en su diario de estudio, solo en este dispositivo.
const PASOS_S = [
  ["📖", "Leer", "Lee la orientación completa en el folleto, despacio y, si estás en grupo, en voz alta."],
  ["🔎", "Comprender", "Asegúrate de entender qué dice el texto antes de interpretarlo."],
  ["💬", "Analizar", "Preguntas para pensar a fondo: no tienen una sola respuesta."],
  ["🌅", "Aplicar", "Saca tu conclusión personal y la del grupo, y escribe tu determinación."],
];
const diarioS = () => ls.get("senderos", {});
function guardarS(id, campos) { const d = diarioS(); d[id] = { ...(d[id] || {}), ...campos, fecha: Date.now() }; ls.set("senderos", d); }
function senderos(sub) {
  const bn = banner("ikeda-escribiendo", "Sección especial", "Senderos de oro de La nueva revolución humana",
    "Las orientaciones de las páginas 40 a 60 del folleto, para leerlas, dialogarlas y convertirlas en fortaleza y convicción.");
  bn.classList.add("b-senderos"); app.append(bn);
  const wrap = el("div", "wrap panel"); app.append(wrap, pie());
  const S = B.senderos;
  if (sub === "diario") return diario(wrap);
  if (sub === "circulo") return circulo(wrap);
  if (sub === "tv" || sub.startsWith("tv-")) return reunionTV(wrap, sub.slice(3));
  const o = S.find(x => x.id === sub);
  if (o) return estudiar(wrap, o);
  // Índice
  const d = diarioS(); const hechas = S.filter(x => d[x.id] && d[x.id].hecha).length;
  wrap.append(
    el("section", "card s-metodo",
      el("div", "s-intro", el("div", null, el("p", "eyebrow", "Cómo estudiar cada orientación"), el("h2", null, "Cuatro pasos: leer, comprender, analizar y aplicar"),
        el("p", "muted", "Puedes estudiar a solas, con tu propio ritmo, o en un círculo de estudio con tu grupo. Lo que escribas se guarda en tu diario de estudio, solo en este dispositivo.")),
        el("div", "s-avance", el("div", { class: "ring", style: `--v:${Math.round(100 * hechas / S.length)};--rc:var(--oro)` }, el("div", null, `${hechas}/${S.length}`)), el("span", "muted", "orientaciones estudiadas"))),
      el("ol", "s-pasos", PASOS_S.map(([ico, t, dd]) => el("li", null, el("span", "ico", ico), el("b", null, t), el("span", null, dd)))),
      el("div", "row", el("a", { class: "btn oro", href: "#senderos-diario" }, "📓 Mi diario de estudio"), el("a", { class: "btn linea", href: "#senderos-circulo" }, "👥 Guía para el círculo de estudio"), el("a", { class: "btn linea", href: "#senderos-tv" }, "📺 Reunión en TV (varios grupos)"))),
    el("div", "s-lista", S.map((x, i) => el("a", { class: "s-card" + (d[x.id] && d[x.id].hecha ? " hecha" : ""), href: "#senderos-" + x.id, style: `animation-delay:${i * 40}ms` },
      el("span", "n", String(i + 1)), el("div", null, el("h3", null, x.titulo), el("p", "muted", `Pág. ${x.p} · ${x.fuente}`)),
      el("span", "estado", d[x.id] && d[x.id].hecha ? "✓ Estudiada" : "Estudiar →")))));
}
function estudiar(wrap, o) {
  const S = B.senderos, i = S.indexOf(o); let paso = 0;
  const g = diarioS()[o.id] || {};
  const area = (campo, ph, filas = 3) => { const t = el("textarea", { rows: filas, placeholder: ph }); t.value = g[campo] || "";
    t.addEventListener("input", () => { g[campo] = t.value; guardarS(o.id, { [campo]: t.value }); }); return t; };
  const card = el("section", "card s-estudio");
  const barra = el("div", "s-barra");
  wrap.append(el("div", "row no-print", el("a", { class: "btn linea sm", href: "#senderos", style: "background:#fff" }, "← Todas las orientaciones")), card);
  function pintar() {
    barra.replaceChildren(...PASOS_S.map(([ico, t], k) => el("button", { type: "button", class: "s-paso" + (k === paso ? " activo" : k < paso ? " hecho" : ""), onclick: () => { paso = k; pintar(); } }, el("span", null, ico), t)));
    const cuerpo = el("div", "s-cuerpo");
    if (paso === 0) cuerpo.append(
      o.escena ? el("p", "s-escena", "📍 " + o.escena) : "",
      el("p", null, "Abre las páginas y lee la orientación completa. La frase central aparece resaltada en dorado."),
      el("button", { class: "btn oro", onclick: () => abrirVisor({ paginas: rango(o.p).map(pdfDe), hl: o.hl || {}, titulo: o.titulo }) }, `📖 Leer la orientación (pág. ${o.p})`),
      bloqueCita(o, "Frase central"),
      el("label", "s-campo", el("b", null, "✍️ La frase que más me tocó el corazón"), area("frase", "Cópiala aquí con sus propias palabras…", 2)));
    if (paso === 1) cuerpo.append(el("p", "muted", "Intenta responder primero en tu mente o en voz alta; luego descubre la respuesta del folleto."),
      ...o.comprender.map(([q, a], k) => { const r = el("div", "s-resp oculto", el("b", null, "Según el folleto: "), a);
        return el("div", "s-preg", el("p", "q", `${k + 1}. ${q}`), el("button", { class: "btn linea sm", onclick: e => { r.classList.remove("oculto"); e.currentTarget.remove(); } }, "Ver la respuesta"), r); }),
      botonesPagina(o));
    if (paso === 2) cuerpo.append(el("p", "muted", "Estas preguntas no tienen una sola respuesta. Busca en el texto, relaciona con tu vida y escucha otras miradas."),
      el("ol", "s-socrat", o.analizar.map(q => el("li", null, q))),
      tps(), el("label", "s-campo", el("b", null, "🗒️ Mis notas del análisis"), area("notas", "Lo que pensé, lo que escuché de otros…", 4)));
    if (paso === 3) cuerpo.append(el("div", "s-idea", el("span", "lbl", "Idea central"), el("p", null, o.idea)),
      el("label", "s-campo", el("b", null, "🙋 Conclusión personal: " + o.personal), area("personal", "Escribe tu respuesta…")),
      el("label", "s-campo", el("b", null, "👥 Conclusión colectiva: " + o.colectivo), area("colectivo", "Lo que concluimos juntos (si estudias en grupo)…")),
      el("label", "s-campo det", el("b", null, "🌅 Mi determinación concreta"), area("det", "Esta semana voy a…", 2)),
      el("button", { class: "btn oro", onclick: () => { guardarS(o.id, { hecha: true }); confeti(90); AUD.fanfarria(); toast("Guardado en tu diario de estudio"); fin(); } }, "Guardar en mi diario ✓"));
    const nav = el("div", "row s-nav",
      paso > 0 ? el("button", { class: "btn linea", onclick: () => { paso--; pintar(); } }, "← Anterior") : "",
      paso < 3 ? el("button", { class: "btn oro", onclick: () => { paso++; pintar(); card.scrollIntoView({ behavior: "smooth", block: "start" }); } }, "Siguiente paso →") : "");
    card.replaceChildren(el("p", "eyebrow", `Orientación ${i + 1} de ${S.length} · pág. ${o.p}`), el("h2", null, o.titulo), el("p", "muted", o.fuente), barra,
      el("h3", "s-titpaso", PASOS_S[paso][0] + " " + PASOS_S[paso][1]), el("p", "hint", PASOS_S[paso][2]), cuerpo, nav);
  }
  function fin() {
    const sig = S[i + 1];
    card.replaceChildren(el("div", "s-fin", el("div", { class: "loto-sala late", html: ICO.loto }), el("h2", null, "¡Orientación estudiada!"),
      el("p", null, "Tu reflexión y tu determinación quedaron en tu diario."), g.det ? el("blockquote", "s-det", g.det) : "",
      el("div", "row", sig ? el("a", { class: "btn oro", href: "#senderos-" + sig.id }, "Siguiente: " + sig.titulo + " →") : el("a", { class: "btn oro", href: "#senderos-diario" }, "Ver mi diario"),
        el("a", { class: "btn linea", href: "#senderos" }, "Todas las orientaciones"))));
  }
  pintar();
}
// Temporizador «Pensar · En parejas · Compartir» para estudiar en grupo.
function tps() {
  const fases = [["🤔 Pensar a solas", 60], ["🗣️ Conversar en parejas", 120], ["👥 Compartir con todos", 180]];
  const lbl = el("b", null, "¿Estudias en grupo? Usa «pensar, en parejas, compartir»"); const t = el("span", "big", ""); let iv = null;
  const caja = el("div", "s-tps", lbl, t, el("div", "row", fases.map(([n, s], k) => el("button", { class: "btn sm linea", type: "button", onclick: () => correr(k) }, n + ` (${s / 60} min)`))));
  function correr(k) {
    clearInterval(iv); let r = fases[k][1]; lbl.textContent = fases[k][0]; t.textContent = fmtTime(r); AUD.tic();
    iv = setInterval(() => { r--; t.textContent = fmtTime(Math.max(0, r)); if (r <= 3 && r > 0) AUD.tic();
      if (r <= 0) { clearInterval(iv); AUD.ok(); if (fases[k + 1]) { toast("Tiempo. Siguiente: " + fases[k + 1][0]); correr(k + 1); } else toast("¡Listo! Anoten la conclusión del grupo."); } }, 1000);
  }
  onCleanup(() => clearInterval(iv));
  return caja;
}
function diario(wrap) {
  const d = diarioS(); const S = B.senderos.filter(x => d[x.id] && (d[x.id].hecha || d[x.id].det || d[x.id].personal || d[x.id].frase));
  const card = el("section", "card s-diario");
  wrap.append(el("div", "row no-print", el("a", { class: "btn linea sm", href: "#senderos", style: "background:#fff" }, "← Todas las orientaciones")), card);
  const campo = (t, v) => v ? el("div", "s-dcampo", el("b", null, t), el("p", null, v)) : "";
  card.append(el("p", "eyebrow", "Senderos de oro"), el("h2", null, "Mi diario de estudio"),
    el("p", "muted no-print", "Se guarda solo en este dispositivo. Puedes descargarlo en PDF para conservarlo o compartirlo."),
    S.length ? el("div", "row no-print", el("button", { class: "btn oro", onclick: () => { const a = document.title; document.title = "Mi diario de estudio - Senderos de oro"; print(); setTimeout(() => document.title = a, 1500); } }, "📄 Descargar PDF"),
      el("button", { class: "btn linea", onclick: async () => { const txt = S.map(x => { const e = d[x.id]; return `*${x.titulo}* (pág. ${x.p})\n` + [["Frase", e.frase], ["Personal", e.personal], ["Colectiva", e.colectivo], ["Determinación", e.det]].filter(z => z[1]).map(z => `${z[0]}: ${z[1]}`).join("\n"); }).join("\n\n");
        try { await navigator.clipboard.writeText(txt); toast("Diario copiado"); } catch { toast("No se pudo copiar"); } } }, "Copiar texto")) : el("p", null, "Aún no hay entradas. ", el("a", { href: "#senderos" }, "Empieza por la primera orientación →")),
    ...S.map(x => { const e = d[x.id];
      return el("article", "s-entrada", el("h3", null, x.titulo), el("p", "muted", `Pág. ${x.p} · ${x.fuente} · ${new Date(e.fecha).toLocaleDateString("es")}`),
        campo("La frase que me tocó", e.frase), campo("Mis notas", e.notas), campo("Conclusión personal", e.personal), campo("Conclusión colectiva", e.colectivo), campo("Mi determinación", e.det),
        el("a", { class: "btn sm linea no-print", href: "#senderos-" + x.id }, "Seguir trabajando →")); }));
}
// Guía del círculo de estudio: roles rotativos (como en los círculos de lectura) y plan de la sesión.
function circulo(wrap) {
  const S = B.senderos;
  const sel = el("select", { "aria-label": "Orientación" }, S.map((x, i) => el("option", { value: x.id }, `${i + 1}. ${x.titulo} (pág. ${x.p})`)));
  const dur = el("select", { "aria-label": "Duración" }, [45, 60, 90].map(n => el("option", { value: n, selected: n === 60 }, n + " minutos")));
  const salida = el("div");
  const ROLES = [["🧭", "Quien facilita", "Abre y cierra, cuida que todos hablen y que el diálogo vuelva al texto."], ["📖", "Quien lee", "Lee la orientación en voz alta, con calma y expresión."],
    ["🔗", "Quien conecta", "Relaciona el texto con la vida diaria, con otras páginas del folleto o con experiencias."], ["✍️", "Quien relata", "Anota las ideas y redacta la conclusión colectiva."], ["⏱️", "Quien cuida el tiempo", "Avisa cuándo pasar de un paso a otro."]];
  function plan() {
    const o = S.find(x => x.id === sel.value); const D = Number(dur.value);
    const t = D === 45 ? [5, 8, 7, 12, 10, 3] : D === 90 ? [8, 12, 12, 28, 22, 8] : [6, 10, 9, 17, 13, 5];
    let m = 0; const paso = (n, tit, ...c) => { const s = m; m += n; return el("div", "paso", el("div", "min", el("b", null, String(s)), "min · " + n + "′"), el("div", null, el("h3", null, tit), ...c)); };
    salida.replaceChildren(el("section", "card",
      el("div", "plan-head", el("div", null, el("p", "eyebrow", `Círculo de estudio · ${D} minutos`), el("h2", null, o.titulo), el("p", "muted", `Pág. ${o.p} · ${o.fuente}`))),
      el("div", "plan",
        paso(t[0], "🔔 Apertura", el("p", null, "Daimoku tres veces al unísono. Se reparten los roles (rotan en cada sesión)."), el("ul", "s-roles", ROLES.map(([i, n, d]) => el("li", null, el("b", null, i + " " + n + ": "), d)))),
        paso(t[1], "📖 Leer", el("p", null, "Quien lee lee la orientación completa en voz alta. Cada persona subraya en silencio la frase que más le toca."), bloqueCita(o, "Frase central")),
        paso(t[2], "🔎 Comprender", el("ol", null, o.comprender.map(([q, a]) => el("li", null, q, el("br"), el("span", "hint", "Respuesta del folleto: " + a))))),
        paso(t[3], "💬 Analizar (pensar · en parejas · compartir)", el("p", null, "Un minuto a solas, dos en parejas y luego todos comparten. Quien conecta relaciona con la vida diaria."), el("ol", null, o.analizar.map(q => el("li", null, q)))),
        paso(t[4], "🌅 Aplicar", el("p", null, el("b", null, "Personal: "), o.personal), el("p", null, el("b", null, "Colectiva: "), o.colectivo), el("p", null, "Quien relata lee la conclusión del grupo. Cada persona escribe su determinación en su diario (app → Senderos de oro).")),
        paso(t[5], "🙏 Cierre", el("p", null, "Una o dos personas comparten su determinación. Daimoku tres veces y se acuerda la orientación de la próxima sesión."))),
      el("div", "row no-print", el("button", { class: "btn oro", onclick: () => { const a = document.title; document.title = "Círculo de estudio - " + o.titulo; print(); setTimeout(() => document.title = a, 1500); } }, "📄 Descargar PDF"),
        el("a", { class: "btn linea", href: "#senderos-" + o.id }, "Estudiarla en la app"))));
  }
  sel.addEventListener("change", plan); dur.addEventListener("change", plan);
  wrap.append(el("div", "row no-print", el("a", { class: "btn linea sm", href: "#senderos", style: "background:#fff" }, "← Todas las orientaciones")),
    el("section", "card no-print", el("p", "eyebrow", "Para la reunión"), el("h2", null, "Guía para el círculo de estudio"),
      el("p", null, "Un círculo de estudio es un grupo pequeño (4 a 10 personas) que lee y dialoga un texto en profundidad. Los roles rotan en cada sesión para que todos participen y nadie quede como espectador."),
      el("div", "row", sel, dur)), el("div", { style: "height:16px" }), salida);
  plan();
}
// ── Modo reunión en TV: un solo televisor, dos o más grupos, sin celulares obligatorios.
// Seis etapas con tiempos sugeridos; quien facilita escribe en la pantalla las conclusiones de cada grupo.
// Sin puntos ni ganadores. Las reuniones se guardan en este dispositivo y se descargan como acta en PDF.
const ETAPAS_TV = [["🔔", "Apertura", 5], ["📖", "Leer", 10], ["🔎", "Comprender", 10], ["💬", "Analizar", 20], ["👥", "Compartir", 15], ["🌅", "Aplicar y cierre", 10], ["📄", "Acta", 0]];
function reunionTV(wrap, sub) {
  const S = B.senderos; const todas = () => ls.get("reuniones", []);
  const guardar = r => { const l = todas().filter(x => x.id !== r.id); l.unshift(r); ls.set("reuniones", l.slice(0, 40)); };
  const ver = todas().find(r => r.id === sub);
  if (ver) return sesion(ver, ver.etapa ?? 6);
  // Preparación
  const sel = el("select", { "aria-label": "Orientación" }, S.map((x, i) => el("option", { value: x.id }, `${i + 1}. ${x.titulo} (pág. ${x.p})`)));
  const nG = el("select", { "aria-label": "Número de grupos" }, [2, 3, 4].map(n => el("option", { value: n }, n + " grupos")));
  const NOMBRES = ["Bambú", "Loto", "León", "Aurora"];
  const ins = NOMBRES.map((n, i) => el("input", { type: "text", value: n, maxlength: 20, "aria-label": "Nombre del grupo " + (i + 1) }));
  const pintaIns = () => ins.forEach((x, i) => x.hidden = i >= Number(nG.value)); nG.addEventListener("change", pintaIns);
  const prev = todas();
  wrap.append(el("div", "row no-print", el("a", { class: "btn linea sm", href: "#senderos", style: "background:#fff" }, "← Todas las orientaciones")),
    el("section", "card", el("p", "eyebrow", "Un televisor para toda la reunión"), el("h2", null, "📺 Reunión en TV"),
      el("p", null, "Conecta la computadora al televisor y pon la pantalla completa. La reunión avanza en seis etapas con tiempos sugeridos (unos 70 minutos). Los grupos dialogan y quien facilita escribe sus conclusiones en la pantalla. No hay puntos ni ganadores: lo importante es lo que cada grupo descubre."),
      el("div", "field", el("b", null, "Orientación"), sel),
      el("div", "field", el("b", null, "Grupos"), el("div", "row", nG), el("div", "equipos", ins)),
      el("div", "row", el("button", { class: "btn oro", onclick: () => {
        const r = { id: "r" + Date.now().toString(36), fecha: Date.now(), o: sel.value, grupos: ins.slice(0, Number(nG.value)).map((x, i) => x.value.trim() || NOMBRES[i]), concl: {}, colectiva: "", det: {} };
        sesion(r, 0);
      } }, "Comenzar la reunión →"))),
    prev.length ? el("section", "card", el("h3", null, "Reuniones anteriores"), el("ul", "tv-prev", prev.map(r => { const o = S.find(x => x.id === r.o);
      return el("li", null, el("a", { href: "#senderos-tv-" + r.id }, `${new Date(r.fecha).toLocaleDateString("es")} · ${o ? o.titulo : ""}`), el("span", "muted", " · " + r.grupos.join(", "))); }))) : "");
  pintaIns();

  function sesion(r, etapa) {
    const o = S.find(x => x.id === r.o) || S[0];
    const save = () => guardar(r);
    wrap.replaceChildren(); window.scrollTo(0, 0);
    history.replaceState(null, "", "#senderos-tv-" + r.id); // recargar o volver retoma esta reunión
    document.body.classList.add("modo-tv"); onCleanup(() => document.body.classList.remove("modo-tv"));
    const stage = el("section", "card tv"); 
    const fs = stage.requestFullscreen ? el("button", { class: "btn linea sm", type: "button", style: "background:#fff", onclick: () => document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen() }, "⛶ Pantalla completa") : "";
    wrap.append(el("div", "row no-print", el("a", { class: "btn linea sm", href: "#senderos", style: "background:#fff" }, "← Salir"), fs), stage);
    const area = (obj, k, ph, filas = 3) => { const t = el("textarea", { rows: filas, placeholder: ph }); t.value = obj[k] || ""; t.addEventListener("input", () => { obj[k] = t.value; save(); }); return t; };
    function pintar() {
      const [ico, nom, min] = ETAPAS_TV[etapa]; r.etapa = etapa; save();
      const barra = el("div", "tv-barra no-print", ETAPAS_TV.map(([i, n], k) => el("button", { type: "button", class: k === etapa ? "activo" : k < etapa ? "hecho" : "", onclick: () => { etapa = k; pintar(); } }, i + " " + n)));
      const c = el("div", "tv-cuerpo");
      if (etapa === 0) c.append(
        el("p", "tv-grande", "Daimoku tres veces al unísono."),
        el("div", "tv-grupos", r.grupos.map((g, i) => el("div", "tv-g eq" + (i % 4 + 1), el("b", null, g), el("span", null, "🧭 Una persona facilita el diálogo"), el("span", null, "✍️ Una persona relata la conclusión")))),
        el("p", "tv-nota", "👵🧑👦 Mezclen edades en cada grupo: la experiencia de los mayores y la mirada de los jóvenes se enriquecen mutuamente."),
        el("p", "tv-nota", `Hoy estudiaremos: «${o.titulo}» (pág. ${o.p}).`));
      if (etapa === 1) c.append(lecturaTV(o));
      if (etapa === 2) c.append(el("p", "tv-nota", "Cada grupo conversa 1 minuto y responde en voz alta. Luego se descubre la respuesta del folleto."), relojTV([["Grupos conversan", 60]]),
        ...o.comprender.map(([q, a], k) => { const r2 = el("div", "tv-resp oculto", "Según el folleto: " + a);
          return el("div", "tv-preg", el("p", "tv-grande", `${k + 1}. ${q}`), el("button", { class: "btn linea no-print", onclick: e => { r2.classList.remove("oculto"); e.currentTarget.remove(); } }, "Ver la respuesta"), r2); }),
        botonesPagina(o));
      if (etapa === 3) c.append(el("ol", "tv-socrat", o.analizar.map(q => el("li", null, q))),
        el("div", "tv-puente", el("b", null, "Pregunta puente entre generaciones"), el("p", null, "¿Cómo se vive esto en los estudios, en el trabajo y en la familia? Que respondan personas de distintas edades.")),
        relojTV([["🤫 Pensar en silencio", 60], ["🗣️ En parejas", 180], ["👥 En cada grupo", 300]]));
      if (etapa === 4) c.append(el("p", "tv-nota", "Quien relata de cada grupo comparte su conclusión; quien facilita la escribe aquí."),
        el("div", "tv-grupos", r.grupos.map((g, i) => el("label", "tv-g eq" + (i % 4 + 1), el("b", null, "Grupo " + g), area(r.concl, g, "Conclusión del grupo…", 5)))),
        el("label", "tv-campo", el("b", null, "🤝 Conclusión colectiva de la reunión"), area(r, "colectiva", "Lo que descubrimos juntos…", 3)));
      if (etapa === 5) c.append(el("div", "s-idea", el("span", "lbl", "Idea central"), el("p", null, o.idea)),
        el("p", "tv-grande", "🙋 " + o.personal), el("p", "tv-nota", "Cada persona piensa su determinación concreta. Algunas la comparten en voz alta; quien facilita puede anotarlas por grupo."),
        el("div", "tv-grupos", r.grupos.map((g, i) => el("label", "tv-g eq" + (i % 4 + 1), el("b", null, "Determinaciones · " + g), area(r.det, g, "Nombre: determinación…", 4)))),
        el("p", "tv-nota", "Para cerrar: daimoku tres veces al unísono."));
      if (etapa === 6) c.append(acta());
      const nav = el("div", "row tv-nav no-print",
        etapa > 0 ? el("button", { class: "btn linea", onclick: () => { etapa--; pintar(); } }, "← Anterior") : "",
        etapa < 6 ? el("button", { class: "btn oro", onclick: () => { save(); etapa++; pintar(); stage.scrollTo?.(0, 0); window.scrollTo(0, 0); } }, etapa === 5 ? "Terminar y ver el acta →" : "Siguiente etapa →") : "");
      stage.replaceChildren(barra, el("div", "tv-cab", el("div", null, el("p", "eyebrow", `${o.titulo} · pág. ${o.p}`), el("h2", null, ico + " " + nom)), min ? el("span", "tv-min", `${min} min`) : ""), c, nav);
    }
    function acta() {
      const blq = (t, v) => v && v.trim() ? el("div", "s-dcampo", el("b", null, t), el("p", null, v)) : "";
      return el("div", "tv-acta",
        el("p", "muted", `${new Date(r.fecha).toLocaleDateString("es", { dateStyle: "long" })} · Grupos: ${r.grupos.join(", ")} · ${o.fuente}`),
        el("blockquote", "tv-cita chica", o.c + ` (Postura de Fe, pág. ${o.p})`),
        ...r.grupos.map(g => blq("Conclusión del grupo " + g, r.concl[g])), blq("Conclusión colectiva", r.colectiva),
        ...r.grupos.map(g => blq("Determinaciones · " + g, r.det[g])),
        el("div", "row no-print", el("button", { class: "btn oro", onclick: () => { save(); const a = document.title; document.title = `Acta reunión ${o.titulo}`; print(); setTimeout(() => document.title = a, 1500); } }, "📄 Descargar el acta en PDF"),
          el("button", { class: "btn linea", onclick: async () => { const t = [`*Reunión: ${o.titulo}* (pág. ${o.p})`, ...r.grupos.map(g => r.concl[g] ? `Grupo ${g}: ${r.concl[g]}` : ""), r.colectiva ? "Conclusión colectiva: " + r.colectiva : "", ...r.grupos.map(g => r.det[g] ? `Determinaciones ${g}: ${r.det[g]}` : "")].filter(Boolean).join("\n\n");
            try { await navigator.clipboard.writeText(t); toast("Acta copiada"); } catch { toast("No se pudo copiar"); } } }, "Copiar para WhatsApp"),
          el("a", { class: "btn linea", href: "#senderos-tv" }, "Nueva reunión")),
        el("p", "hint no-print", "El acta queda guardada en este dispositivo, en «Reuniones anteriores»."));
    }
    save(); pintar();
  }
}
// Lectura en el televisor: el texto transcrito del folleto, a todo lo ancho, con párrafos numerados
// para leer por turnos, la frase central resaltada, letra ajustable (A−/A+) y modo «un párrafo a la vez».
function lecturaTV(o) {
  const bl = o.texto || [];
  const caja = el("div", "tv-lectura");
  let escala = Number(ls.get("tv_letra", 1)) || 1, modo = ls.get("tv_modo", "todo"), actual = 0;
  const parrafos = bl.filter(b => b[0] === "p");
  const aplicarLetra = () => { caja.style.setProperty("--tvl", escala); ls.set("tv_letra", escala); pct.textContent = Math.round(escala * 100) + "%"; };
  const pct = el("span", "tv-pct");
  const letra = d => () => { escala = Math.min(2.2, Math.max(.6, Math.round((escala + d) * 10) / 10)); aplicarLetra(); };
  const texto = b => { // párrafo con el tramo de la frase central marcado
    const [, t, , m] = b; if (!m) return [t];
    return [t.slice(0, m[0]), el("mark", null, t.slice(m[0], m[1])), t.slice(m[1])];
  };
  const pp = (b, n) => el("p", { class: "tv-p" + (b[3] ? " central" : "") }, el("span", { class: "tv-num", "aria-label": "Párrafo " + n }, String(n)), el("span", null, texto(b)));
  const bModo = el("button", { class: "btn linea sm", type: "button", onclick: () => { modo = modo === "todo" ? "uno" : "todo"; ls.set("tv_modo", modo); pintarL(); } });
  const guia = el("p", "tv-l-nota");
  function pintarL() {
    caja.replaceChildren(); caja.classList.toggle("uno", modo === "uno");
    bModo.textContent = modo === "todo" ? "▶ Un párrafo a la vez" : "☰ Ver todo el texto";
    if (!bl.length) { caja.append(el("p", "tv-nota", "El texto de esta orientación no está disponible; usa «Ver la página original».")); return; }
    if (modo === "todo") {
      let n = 0;
      caja.append(el("h3", "tv-l-tit", o.titulo), ...bl.map(b => b[0] === "h" ? el("h4", "tv-l-sub", b[1]) : b[0] === "f" ? el("p", "tv-fuente", "— " + b[1]) : pp(b, ++n)));
      guia.textContent = "Lean por turnos, un párrafo cada persona. La frase central aparece resaltada.";
      return;
    }
    actual = Math.min(actual, parrafos.length - 1);
    const b = parrafos[actual], pos = bl.indexOf(b);
    const sub = bl.slice(0, pos).reverse().find(x => x[0] === "h" || x[0] === "f"); // subtítulo de la sección en curso
    const fuente = bl.slice(pos + 1).find(x => x[0] !== "p");
    caja.append(el("h3", "tv-l-tit", o.titulo), sub && sub[0] === "h" ? el("h4", "tv-l-sub", sub[1]) : "", pp(b, actual + 1),
      fuente && fuente[0] === "f" && bl[pos + 1] === fuente ? el("p", "tv-fuente", "— " + fuente[1]) : "",
      el("div", "row tv-l-nav no-print",
        el("button", { class: "btn linea", disabled: actual === 0, onclick: () => { actual--; pintarL(); } }, "← Párrafo anterior"),
        el("span", "tv-l-cont", `Párrafo ${actual + 1} de ${parrafos.length}`),
        el("button", { class: "btn oro", disabled: actual >= parrafos.length - 1, onclick: () => { actual++; pintarL(); } }, "Siguiente párrafo →")));
    guia.textContent = "Cada persona lee un párrafo; quien facilita avanza con los botones o con las flechas ← → del teclado.";
  }
  const tecla = e => {
    if (modo !== "uno" || !caja.isConnected || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
    if (e.key === "ArrowRight" && actual < parrafos.length - 1) { actual++; pintarL(); }
    if (e.key === "ArrowLeft" && actual > 0) { actual--; pintarL(); }
  };
  document.addEventListener("keydown", tecla); onCleanup(() => document.removeEventListener("keydown", tecla));
  const barra = el("div", "row tv-l-barra no-print",
    el("div", "tv-letra", el("button", { class: "btn linea sm", type: "button", "aria-label": "Letra más pequeña", onclick: letra(-.1) }, "A−"), pct,
      el("button", { class: "btn linea sm", type: "button", "aria-label": "Letra más grande", onclick: letra(.1) }, "A+")),
    bModo,
    el("button", { class: "btn linea sm", type: "button", onclick: () => abrirVisor({ paginas: rango(o.p).map(pdfDe), hl: o.hl || {}, titulo: o.titulo }) }, "📄 Ver la página original"));
  aplicarLetra(); pintarL();
  return el("div", "tv-leer", o.escena ? el("p", "tv-nota", "📍 " + o.escena) : "", barra, guia, caja);
}
// Reloj grande con fases (por ejemplo 1′ en silencio, 3′ en parejas, 5′ en grupo).
function relojTV(fases) {
  const lbl = el("b", null, fases.length > 1 ? "Elige una fase para empezar" : fases[0][0]); const t = el("span", "tv-reloj", fmtTime(fases[0][1])); let iv = null;
  function correr(k) {
    clearInterval(iv); let r = fases[k][1]; lbl.textContent = fases[k][0]; t.textContent = fmtTime(r); t.classList.remove("fin"); AUD.tic();
    iv = setInterval(() => { r--; t.textContent = fmtTime(Math.max(0, r)); if (r <= 5 && r > 0) AUD.tic();
      if (r <= 0) { clearInterval(iv); AUD.ok(); t.classList.add("fin"); if (fases[k + 1]) { toast("Tiempo. Sigue: " + fases[k + 1][0]); setTimeout(() => correr(k + 1), 1500); } } }, 1000);
  }
  onCleanup(() => clearInterval(iv));
  return el("div", "tv-tps", lbl, t, el("div", "row no-print", fases.map(([n, s], k) => el("button", { class: "btn sm linea", type: "button", onclick: () => correr(k) }, `▶ ${n} (${s / 60}′)`)),
    el("button", { class: "btn sm linea", type: "button", onclick: () => { clearInterval(iv); t.textContent = fmtTime(fases[0][1]); lbl.textContent = "Detenido"; } }, "■ Detener")));
}

// ───────────────────────────────────────── DINÁMICAS
function dinamicas() {
  app.append(banner("ikeda-mundial", "Módulo III", "Generador de dinámicas",
    "Arma el plan de tu reunión con el contenido del folleto: lectura, diálogo, actividad y determinación. Cópialo, compártelo o imprímelo."));
  const wrap = el("div", "wrap narrow panel"); app.append(wrap, pie());
  const prev = ls.get("din", { tema: "1", dur: 60, grupo: "mediano", publico: "general", formato: "presencial" });
  const seg = (name, opts, val) => el("div", "seg", opts.map(([v, txt]) => el("label", null, el("input", { type: "radio", name, value: v, checked: String(val) === String(v) }), el("span", null, txt))));
  const form = el("section", "card no-print",
    el("h2", null, "Tu reunión"),
    el("div", "field", el("b", null, "Tema"), seg("tema", [["azar", "Sorpréndeme"], ...Object.entries(B.temas).map(([t, x]) => [t, x.nombre])], prev.tema)),
    el("div", "field", el("b", null, "Duración"), seg("dur", [[30, "30 min"], [45, "45 min"], [60, "60 min"], [90, "90 min"]], prev.dur)),
    el("div", "field", el("b", null, "Tamaño del grupo"), seg("grupo", [["pequeño", "Pequeño (hasta 8)"], ["mediano", "Mediano (9 a 20)"], ["grande", "Grande (más de 20)"]], prev.grupo)),
    el("div", "field", el("b", null, "Participantes"), seg("publico", [["general", "General"], ["jovenes", "Jóvenes"], ["nuevos", "Nuevos miembros e invitados"], ["lideres", "Responsables"]], prev.publico)),
    el("div", "field", el("b", null, "Formato"), seg("formato", [["presencial", "Presencial"], ["virtual", "Virtual"]], prev.formato)),
    el("div", "field", el("b", null, "Actividad"), seg("act", [["azar", "Sorpréndeme"], ...B.actividades.map(a => [a.clave, a.nombre])], prev.act || "azar")),
    el("div", "row", el("button", { class: "btn oro", onclick: () => generar() }, "✨ Generar dinámica")));
  const salida = el("div");
  wrap.append(form, el("div", { style: "height:18px" }), salida);
  const v = n => form.querySelector(`input[name=${n}]:checked`).value;
  function generar() {
    const o = { tema: v("tema"), dur: Number(v("dur")), grupo: v("grupo"), publico: v("publico"), formato: v("formato"), act: v("act") };
    ls.set("din", o);
    const t = o.tema === "azar" ? pick(Object.keys(B.temas)) : o.tema;
    salida.replaceChildren(plan(t, o)); salida.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function plan(t, o) {
    const D = B.din[t];
    const lect = shuffle(D.lecturas).slice(0, o.dur >= 60 ? 2 : 1);
    const preg = shuffle(D.preguntas).slice(0, o.dur >= 60 ? 3 : 2);
    if (o.publico === "nuevos") preg.unshift("¿Qué te llamó la atención de lo que escuchamos hoy? No hay respuestas equivocadas.");
    if (o.publico === "lideres") preg.push("¿Cómo llevaré este punto a quienes acompaño? ¿A quién visitaré esta semana?");
    if (o.publico === "jovenes") preg.push("¿Cómo vivirías este punto en tus estudios, tu trabajo o tus redes sociales?");
    const rompe = pick(B.rompehielos);
    const acts = B.actividades.filter(a => a.grupo === o.grupo || (o.grupo !== "pequeño" && a.grupo === "mediano") || a.grupo === "pequeño");
    const act = B.actividades.find(a => a.clave === o.act) || pick(acts.length ? acts : B.actividades);
    // Preguntas capciosas del tema (o de otros si faltan) para la actividad «¿Verdad o trampa?»
    const capc = act.clave === "capciosas" ? shuffle(B.capciosas.filter(q => q.t == t)).concat(shuffle(B.capciosas.filter(q => q.t != t))).slice(0, o.dur >= 60 ? 5 : 3) : [];
    const cierre = pick(B.cierres);
    const citaFinal = pick(B.citas.filter(c => c.t == t).concat(B.citas.filter(c => c.t != t)).slice(0, 4));
    const virtual = o.formato === "virtual";
    // distribución del tiempo
    const base = { apertura: 8, rompe: rompe.min, lectura: 6 * lect.length, dialogo: 0, act: act.min, cierre: 6 };
    base.dialogo = Math.max(6, o.dur - (base.apertura + base.rompe + base.lectura + base.act + base.cierre));
    if (o.dur <= 30) { base.act = Math.min(base.act, 10); base.dialogo = Math.max(5, o.dur - (base.apertura + base.rompe + base.lectura + base.act + base.cierre)); }
    let reloj = 0; const m = n => { const s = reloj; reloj += n; return s; };
    const paso = (min, dur, titulo, ...cont) => el("div", "paso", el("div", "min", el("b", null, String(min)), "min · " + dur + "′"), el("div", null, el("h3", null, titulo), ...cont));
    const txt = []; // versión en texto para copiar o compartir
    const T = temaNombre(t);
    txt.push(`*Dinámica de reunión: ${T}*`, `Duración: ${o.dur} min · Grupo ${o.grupo} · ${virtual ? "Virtual" : "Presencial"}`, "");
    const pasos = [];
    pasos.push(paso(m(base.apertura), base.apertura, "🔔 Apertura", el("ul", null, el("li", null, "Gongyo y daimoku juntos (cuidando una sola voz, págs. 30-31)."), el("li", null, "Bienvenida y presentación del tema: " + T + "."))));
    txt.push(`1. Apertura (${base.apertura}′): gongyo y daimoku; bienvenida.`);
    pasos.push(paso(m(base.rompe), base.rompe, "🤝 Rompehielo: " + rompe.nombre, el("ol", null, rompe.pasos.map(p => el("li", null, virtual ? p.replace("ovillo de lana", "turno de palabra").replace("De pie", "Pulgar arriba").replace("sentado", "pulgar abajo") : p)))));
    txt.push(`2. Rompehielo «${rompe.nombre}» (${base.rompe}′): ${rompe.pasos.join(" ")}`);
    pasos.push(paso(m(base.lectura), base.lectura, "📖 Lectura del folleto", el("p", "hint", "Una persona lee en voz alta; el grupo sigue el texto."), ...lect.map(l => bloqueCita(l, l.titulo))));
    txt.push(`3. Lectura (${base.lectura}′): ` + lect.map(l => `«${l.c}» (Postura de Fe, pág. ${l.p})`).join(" / "));
    pasos.push(paso(m(base.dialogo), base.dialogo, "💬 Diálogo", el("ul", null, preg.map(p => el("li", null, p)))));
    txt.push(`4. Diálogo (${base.dialogo}′): ` + preg.map(p => "• " + p).join(" "));
    const aPasos = act.pasos.map(p => virtual ? p.replace("mesas o salas virtuales", "salas virtuales").replace("hoja", "documento compartido") : p);
    pasos.push(paso(m(base.act), base.act, "🎯 Actividad: " + act.nombre, el("ol", null, aPasos.map(p => el("li", null, p))),
      capc.length ? el("div", "capc-lista", capc.map((q, i) => el("details", "capc-item",
        el("summary", null, el("b", null, `${i + 1}. ${q.q}`), el("ol", { type: "A" }, shuffle([q.a, ...q.d]).map(x => el("li", null, x)))),
        el("p", null, el("b", null, "Respuesta: "), q.a), el("p", "hint", "🪤 " + q.trampa), bloqueCita(q)))) : null,
      act.clave === "gongyo" ? el("div", "audios", AUDIOS_GONGYO.map(([tt, d, url]) => el("div", "audio",
        el("b", null, tt), el("span", "muted", d),
        el("iframe", { class: "no-print", title: tt.slice(2), loading: "lazy", allow: "autoplay", src: "https://w.soundcloud.com/player/?url=" + encodeURIComponent(url) + "&color=%23e2a93b&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false" }),
        el("a", { class: "btn linea sm", href: url, target: "_blank", rel: "noopener" }, "Abrir en SoundCloud ↗"), el("span", "solo-print", url))), el("p", "credito", CREDITO_AUDIOS)) : null,
      virtual && act.clave === "gongyo" ? el("p", "hint", "En reunión virtual, quien facilita comparte el audio de su pantalla (con «compartir sonido») y los demás recitan con el micrófono apagado.") : null,
      ["duelo", "torre", "capciosas", "senderos"].includes(act.clave) ? el("a", { class: "btn sm linea no-print", href: { duelo: "#juegos-concurso", torre: "#juegos-torre", capciosas: "#juegos-capciosas", senderos: "#senderos-circulo" }[act.clave], style: "margin-top:10px" }, "Abrir el juego") : null));
    txt.push(`5. Actividad «${act.nombre}» (${base.act}′): ${aPasos.join(" ")}`);
    capc.forEach((q, i) => txt.push(`   ${i + 1}) ${q.q} — Respuesta: ${q.a}. Trampa: ${q.trampa} (pág. ${q.p})`));
    if (act.clave === "gongyo") AUDIOS_GONGYO.forEach(([tt, , url]) => txt.push(`   ${tt.slice(2)}: ${url}`)) || txt.push(`   (${CREDITO_AUDIOS})`);
    pasos.push(paso(m(base.cierre), base.cierre, "🌅 Determinación y cierre", el("p", null, cierre), bloqueCita(citaFinal, "Cita para cerrar")));
    txt.push(`6. Cierre (${base.cierre}′): ${cierre} Cita: «${citaFinal.c}» (pág. ${citaFinal.p})`);
    txt.push("", "Generado con la app de estudio «Postura de Fe».");
    // Anexo para el PDF: las páginas del folleto que usa esta dinámica, con los fragmentos resaltados.
    const usadas = new Map();
    const usar = (item, etiqueta) => rango(item.p).forEach(n => {
      const u = usadas.get(n) || { usos: new Set(), hl: [] }; u.usos.add(etiqueta);
      if (item.hl && item.hl[String(n)]) u.hl.push(...item.hl[String(n)]); usadas.set(n, u);
    });
    usar({ p: "30-31" }, "Apertura: invocar con una sola voz");
    lect.forEach(l => usar(l, "Lectura: " + l.titulo));
    capc.forEach((q, i) => usar(q, "Pregunta capciosa " + (i + 1)));
    if (act.clave === "gongyo") usar({ p: "22-27" }, "Actividad: significado del gongyo");
    usar(citaFinal, "Cita para cerrar");
    const paginasAnexo = [...usadas.keys()].sort((a, b) => a - b);
    const anexo = el("section", "anexo", el("h2", null, "Páginas del folleto usadas en esta dinámica"),
      el("p", "muted", "Folleto «Postura de Fe». Los fragmentos citados aparecen resaltados."),
      paginasAnexo.map(n => { const u = usadas.get(n);
        return el("figure", "anexo-pag", el("div", "hoja-print", el("img", { src: `paginas/p${String(pdfDe(n)).padStart(2, "0")}.webp`, alt: "Página " + n + " del folleto", loading: "eager" }),
          ...u.hl.map(([x, y, w, h]) => el("div", { class: "hl-print", style: `left:${x - .4}%;top:${y - .3}%;width:${w + .8}%;height:${h + .6}%` }))),
          el("figcaption", null, el("b", null, "Pág. " + n), " · " + [...u.usos].join(" · "))); }));
    async function descargarPDF() {
      toast("Preparando el PDF…");
      await Promise.all([...anexo.querySelectorAll("img")].map(i => i.decode().catch(() => {})));
      const antes = document.title; document.title = `Dinámica ${T} (${o.dur} min)`;
      const cerrados = [...salida.querySelectorAll("details:not([open])")]; cerrados.forEach(d => d.open = true); // respuestas visibles en el PDF
      try { print(); } catch { toast("Usa el menú del navegador: Imprimir → Guardar como PDF"); }
      setTimeout(() => { document.title = antes; cerrados.forEach(d => d.open = false); }, 1500);
    }
    const texto = txt.join("\n");
    return el("section", "card",
      el("div", "plan-head", el("div", null, el("p", "eyebrow", "Plan de reunión · " + o.dur + " minutos"), el("h2", null, T), el("p", "muted", `Grupo ${o.grupo} · ${{ general: "General", jovenes: "Jóvenes", nuevos: "Nuevos miembros e invitados", lideres: "Responsables" }[o.publico]} · ${virtual ? "Virtual" : "Presencial"}`)),
        el("span", { class: "tag", "data-t": t }, "Tema " + t)),
      el("div", "plan", pasos),
      el("div", "row no-print",
        el("button", { class: "btn oro", onclick: () => { salida.replaceChildren(plan(t, o)); } }, "↻ Otra variante"),
        el("button", { class: "btn linea", onclick: async () => { try { await navigator.clipboard.writeText(texto); toast("Plan copiado"); } catch { toast("No se pudo copiar"); } } }, "Copiar texto"),
        el("a", { class: "btn linea", href: "https://wa.me/?text=" + encodeURIComponent(texto), target: "_blank", rel: "noopener" }, "Compartir por WhatsApp"),
        el("button", { class: "btn linea", onclick: descargarPDF }, "📄 Descargar PDF")),
      el("p", "hint no-print", `El PDF incluye el plan y ${paginasAnexo.length} páginas del folleto con los fragmentos resaltados. En la ventana de impresión elige «Guardar como PDF».`),
      anexo);
  }
}

// ───────────────────────────────────────── FOLLETO
const INDICE = [
  ["Práctica para uno", null], ["Pasos para lograr la budeidad", 1], ["El Gohonzon", 3], ["Un espejo limpio de la vida", 3], ["Expresión del estado de vida triunfal de Nichiren", 5],
  ["La Torre de los Tesoros", 6], ["El Gohonzon existe en la fe", 7], ["El estandarte de la propagación", 7], ["La imagen del Gohonzon", 8], ["Palabras e imagen: universalidad subjetiva", 10],
  ["Diagrama del Gohonzon", 14], ["Nam-myoho-renge-kyo", 15], ["¿Qué significa Myoho-renge-kyo?", 17], ["¿En qué debemos pensar cuando invocamos?", 18], ["¿Qué actitud debemos tener cuando invocamos?", 20],
  ["Gongyo", 22], ["El significado del gongyo", 26], ["Una postura de victoria", 28], ["Práctica cotidiana para el momento crucial", 33],
  ["Práctica para los demás", null], ["Shakubuku: revelación del verdadero potencial", 37], ["La oración por el kosen-rufu", 40], ["¡Porque son bodisatvas de la tierra!", 41],
  ["Cultivemos los tesoros del corazón", 42], ["Distintas personas con un mismo propósito", 43], ["¿Qué es la Soka Gakkai para nosotros?", 44], ["La contienda del kosen-rufu", 45],
  ["¿Qué significa el rugido del león?", 46], ["El camino del maestro y discípulo es estricto", 47], ["¿Qué es el kosen-rufu?", 48], ["¡Yo soy Shin'ichi Yamamoto!", 49],
  ["¿Qué es un juramento en el budismo?", 50], ["Cómo se origina el término «Soka»", 51], ["El gran león del kosen-rufu", 52], ["Actitud negligente de los líderes", 53],
  ["En las buenas y en las malas con el mentor", 53], ["La relación de maestro y discípulo se mantiene incólume", 54], ["El Buda es la vida misma", 56], ["¿Por qué tener un maestro?", 58], ["¿Por qué funciona la relación maestro y discípulo?", 59],
];
// Audios para practicar el gongyo (SoundCloud, set «Práctica budista» de Difusión Total Ikeda)
const AUDIOS_GONGYO = [
  ["🐢 Gongyo lento", "Para aprender la pronunciación y el ritmo, frase por frase.", "https://soundcloud.com/difusion-total-ikeda/gongyo-lento-sgi"],
  ["⚡ Gongyo rápido", "Para practicar al ritmo habitual de la recitación.", "https://soundcloud.com/difusion-total-ikeda/practica-de-gongyo-para-principiantes-version-rapida"],
];
const CREDITO_AUDIOS = "Contribución de Chikako Sawada, miembro de la SGIP";
function audiosGongyo() {
  return el("section", { class: "card audios-gongyo", id: "audios-gongyo" },
    el("p", "eyebrow", "Para principiantes"), el("h3", null, "🎧 Practica el gongyo"),
    el("p", "muted", "Recita junto con el audio. Empieza con la versión lenta y, cuando te sientas seguro, pasa a la rápida. El texto y su significado están en las págs. 22-27."),
    el("div", "audios", AUDIOS_GONGYO.map(([t, d, url]) => el("div", "audio",
      el("b", null, t), el("span", "muted", d),
      el("iframe", { title: t.slice(2), loading: "lazy", allow: "autoplay", src: "https://w.soundcloud.com/player/?url=" + encodeURIComponent(url) + "&color=%23e2a93b&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false" }),
      el("a", { class: "btn linea sm", href: url, target: "_blank", rel: "noopener" }, "Abrir en SoundCloud ↗")))),
    el("p", "credito", CREDITO_AUDIOS));
}
function folleto(sub) {
  app.append(banner("sendero-bambu", "Módulo IV", "El folleto completo",
    "Como no hay un folleto impreso, aquí puedes consultar cada página, buscar cualquier palabra y abrir el PDF original."));
  const wrap = el("div", "wrap panel"); app.append(wrap, pie());
  const abrir = n => abrirVisor({ paginas: [n], titulo: "Folleto Postura de Fe" });
  const q = el("input", { type: "search", placeholder: "Buscar en el folleto (p. ej. «espejo», «Toda», «juramento»)", "aria-label": "Buscar en el folleto", style: "width:100%" });
  const res = el("ul", "res");
  const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const textos = FOLLETO.map(t => t.replace(/\s+/g, " "));
  const textosN = textos.map(norm);
  let deb;
  q.addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(buscar, 180); });
  function buscar() {
    const term = norm(q.value.trim()); res.replaceChildren();
    if (term.length < 3) return;
    let total = 0;
    textosN.forEach((t, i) => {
      let pos = t.indexOf(term); if (pos < 0) return;
      const n = (t.match(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length; total += n;
      const a = Math.max(0, pos - 70), b = Math.min(t.length, pos + term.length + 90);
      const orig = textos[i];
      const frag = el("span", null, (a ? "…" : "") + orig.slice(a, pos), el("mark", null, orig.slice(pos, pos + term.length)), orig.slice(pos + term.length, b) + (b < t.length ? "…" : ""));
      res.append(el("li", null, el("button", { type: "button", onclick: () => abrir(i + 1) }, el("b", null, etiquetaPdf(i + 1) + (n > 1 ? ` (${n})` : "") + " · "), frag)));
    });
    if (!total) res.append(el("li", "muted", "Sin resultados."));
  }
  const indice = el("div", "indice", INDICE.map(([t, p]) => p == null ? el("p", "parte", t) : el("button", { type: "button", onclick: () => abrir(pdfDe(p)) }, el("span", null, t), el("span", null, "pág. " + p))));
  const thumbs = el("div", "thumbs", Array.from({ length: TOTAL }, (_, i) => el("button", { type: "button", onclick: () => abrir(i + 1) },
    el("img", { src: `paginas/p${String(i + 1).padStart(2, "0")}.webp`, alt: "", loading: "lazy" }), etiquetaPdf(i + 1))));
  wrap.append(el("div", "lay2",
    el("section", "card", el("h3", null, "Índice"), indice, ART ? null : el("a", { class: "btn linea sm", href: "folleto/postura-de-fe.pdf", target: "_blank", rel: "noopener" }, "Descargar el PDF original")),
    el("div", { style: "display:flex;flex-direction:column;gap:18px" },
      el("section", "card", el("h3", null, "Buscar"), q, res),
      el("section", "card", el("h3", null, "Todas las páginas"), thumbs),
      audiosGongyo())));
  if (sub === "audios") requestAnimationFrame(() => document.getElementById("audios-gongyo")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const n = Number(sub); if (n >= 1 && n <= 60) abrir(pdfDe(n));
}

window.addEventListener("hashchange", router);
router();
})();
