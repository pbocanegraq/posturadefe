# -*- coding: utf-8 -*-
"""Genera los datos de la app a partir de herramientas/banco.py y del PDF del folleto.

Uso:  python3 herramientas/construir.py

Hace tres cosas:
  1. Extrae el texto de cada página del PDF (para el buscador del folleto).
  2. Busca cada cita «c» del banco en las páginas indicadas y calcula los rectángulos
     que la resaltan sobre la imagen de la página (en % del ancho y alto).
  3. Escribe datos/banco.js, datos/folleto.js y api/_desarrollo.js.

Requiere pdftotext (poppler-utils). Si una cita no se encuentra en el PDF, lo avisa:
revise que esté copiada tal cual del folleto.
"""
import html, json, os, re, subprocess, sys, unicodedata
from xml.etree import ElementTree as ET

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "herramientas"))
import banco  # noqa: E402

PDF = os.path.join(RAIZ, "folleto", "postura-de-fe.pdf")
DESFASE = 5  # página impresa N = página PDF N + 5


def norm_char(ch):
    d = unicodedata.normalize("NFKD", ch)
    return "".join(c for c in d if not unicodedata.combining(c)).lower()


def alnum(s):
    out = []
    for ch in s:
        for c in norm_char(ch):
            if c.isalnum():
                out.append(c)
    return "".join(out)


def leer_paginas():
    xml = subprocess.run(["pdftotext", "-bbox-layout", PDF, "-"], capture_output=True, text=True).stdout
    # pdftotext produce XHTML; quitamos el espacio de nombres para recorrerlo fácil
    xml = re.sub(r'\sxmlns="[^"]+"', "", xml, count=1)
    xml = re.sub(r"<!DOCTYPE[^>]*>", "", xml)
    root = ET.fromstring(xml)
    paginas = []
    for pg in root.iter("page"):
        W, H = float(pg.get("width")), float(pg.get("height"))
        palabras, lineas_txt = [], []
        for li, line in enumerate(pg.iter("line")):
            ws = []
            for w in line.iter("word"):
                t = w.text or ""
                palabras.append(dict(t=t, x0=float(w.get("xMin")) / W, y0=float(w.get("yMin")) / H,
                                     x1=float(w.get("xMax")) / W, y1=float(w.get("yMax")) / H, li=li))
                ws.append(t)
            lineas_txt.append(" ".join(ws))
        # flujo de caracteres alfanuméricos con índice de palabra
        flujo, idx = [], []
        for i, w in enumerate(palabras):
            # el número de página al pie no forma parte del texto (rompería citas entre páginas)
            a = "" if (w["y0"] > 0.88 and w["t"].strip().isdigit()) else alnum(w["t"])
            flujo.append(a)
            idx.extend([i] * len(a))
        paginas.append(dict(palabras=palabras, flujo="".join(flujo), idx=idx,
                            texto="\n".join(lineas_txt)))
    return paginas


def resaltar_texto(bloques, cita, ref):
    """Copia los bloques de texto transcrito y marca en cada párrafo el tramo [inicio, fin) de la cita central."""
    bl = [list(b) for b in bloques]
    flujo, mapa = [], []  # carácter alfanumérico normalizado → (bloque, posición en el texto original)
    for bi, b in enumerate(bl):
        if b[0] != "p":
            continue
        for ci, ch in enumerate(b[1]):
            for c in norm_char(ch):
                if c.isalnum():
                    flujo.append(c); mapa.append((bi, ci))
    pos = "".join(flujo).find(alnum(cita))
    if pos < 0:
        print(f"  ! {ref}: la frase central no aparece en el texto transcrito")
        return bl
    fin = pos + len(alnum(cita)) - 1
    tramos = {}
    for bi, ci in mapa[pos:fin + 1]:
        a, z = tramos.get(bi, (ci, ci))
        tramos[bi] = (min(a, ci), max(z, ci))
    for bi, (a, z) in tramos.items():
        bl[bi].append([a, z + 1])
    return bl


def rango(p):
    p = str(p)
    if "-" in p:
        a, b = p.split("-")
        return list(range(int(a), int(b) + 1))
    return [int(p)]


def buscar(paginas, cita, p):
    """Devuelve {pagina_impresa: [[x,y,w,h], ...]} y la lista de partes no encontradas."""
    if not cita:
        return {}, []
    imp = rango(p)
    # ampliamos una página a cada lado por si la cita cruza el salto de página
    cand = [n for n in range(min(imp) - 1, max(imp) + 2) if 0 <= n + DESFASE - 1 < len(paginas)]
    # concatenamos el flujo de las páginas candidatas
    flujo, mapa = "", []
    for n in cand:
        pg = paginas[n + DESFASE - 1]
        flujo += pg["flujo"]
        mapa.extend((n, i) for i in pg["idx"])
    partes = [x for x in re.split(r"\[…\]|\[\.\.\.\]|…|\.\.\.", cita) if alnum(x)]
    marcas, faltan = {}, []
    for parte in partes:
        a = alnum(parte)
        pos = flujo.find(a)
        if pos < 0:
            # tolerancia: probar sin los 6 primeros/últimos caracteres (comillas, cortes)
            a2 = a[6:-6] if len(a) > 30 else a
            pos = flujo.find(a2)
            a = a2 if pos >= 0 else a
        if pos < 0:
            faltan.append(parte.strip()[:70])
            continue
        usados = sorted(set(mapa[pos:pos + len(a)]))
        for n, wi in usados:
            marcas.setdefault(n, set()).add(wi)
    rects = {}
    for n, wis in marcas.items():
        pal = paginas[n + DESFASE - 1]["palabras"]
        por_linea = {}
        for wi in wis:
            w = pal[wi]
            r = por_linea.setdefault(w["li"], [w["x0"], w["y0"], w["x1"], w["y1"]])
            r[0], r[1] = min(r[0], w["x0"]), min(r[1], w["y0"])
            r[2], r[3] = max(r[2], w["x1"]), max(r[3], w["y1"])
        rects[n] = [[round(r[0] * 100, 2), round(r[1] * 100, 2), round((r[2] - r[0]) * 100, 2),
                     round((r[3] - r[1]) * 100, 2)] for r in sorted(por_linea.values(), key=lambda r: (r[1], r[0]))]
    return rects, faltan


def main():
    paginas = leer_paginas()
    avisos = []

    def marcar(item, tipo, ref):
        c = item.get("c")
        if not c:
            return
        rects, faltan = buscar(paginas, c, item["p"])
        if rects:
            item["hl"] = {str(k): v for k, v in rects.items()}
        sin_texto = all(not paginas[n + DESFASE - 1]["flujo"] for n in rango(item["p"]))
        if faltan and not sin_texto:
            avisos.append(f"{ref} ({tipo}, pág. {item['p']}): no se encontró «{faltan[0]}…»")

    sel = []
    for i, q in enumerate(banco.SEL, 1):
        q = dict(q, ref=f"PF-S{i:03d}")
        if q["ref"] in getattr(banco, "QUITAR", ()):
            continue
        marcar(q, "selección", q["ref"])
        sel.append(q)
    dev = []
    for i, q in enumerate(banco.DEV, 1):
        q = dict(q, ref=f"PF-D{i:02d}")
        if q["ref"] in getattr(banco, "QUITAR", ()):
            continue
        marcar(q, "desarrollo", q["ref"])
        dev.append(q)
    vf = []
    for i, q in enumerate(banco.VF, 1):
        q = dict(q, ref=f"PF-V{i:02d}")
        if q["ref"] in getattr(banco, "QUITAR", ()):
            continue
        marcar(q, "verdadero/falso", q["ref"])
        vf.append(q)
    citas = []
    for i, q in enumerate(banco.CITAS, 1):
        m = re.search(r"\[\[(.+?)\]\]", q["texto"])
        q = dict(q, ref=f"PF-C{i:02d}", palabra=m.group(1), c=q["texto"].replace("[[", "").replace("]]", ""))
        marcar(q, "cita", q["ref"])
        citas.append(q)

    capc = []
    for i, q in enumerate(banco.CAPCIOSAS, 1):
        q = dict(q, ref=f"PF-K{i:02d}")
        if q["ref"] in getattr(banco, "QUITAR", ()):
            continue
        marcar(q, "capciosa", q["ref"])
        capc.append(q)

    nums = []
    for i, q in enumerate(getattr(banco, "NUMEROS", []), 1):
        q = dict(q, ref=f"PF-N{i:02d}")
        if q["c"]:
            marcar(q, "número", q["ref"])
        nums.append(q)

    send = []
    ruta_txt = os.path.join(RAIZ, "herramientas", "senderos_texto.json")
    textos = json.load(open(ruta_txt, encoding="utf-8")) if os.path.exists(ruta_txt) else {}
    for q in banco.SENDEROS:
        q = dict(q, ref=f"PF-O-{q['id']}")
        marcar(q, "sendero", q["ref"])
        if q["id"] in textos:
            q["texto"] = resaltar_texto(textos[q["id"]], q["c"], q["ref"])
        send.append(q)

    din = {}
    for t, d in banco.DIN_TEMAS.items():
        lects = []
        for j, l in enumerate(d["lecturas"], 1):
            l = dict(l, ref=f"PF-L{t}{j}")
            marcar(l, "lectura", l["ref"])
            lects.append(l)
        din[t] = dict(lecturas=lects, preguntas=d["preguntas"])

    datos = dict(
        temas={k: dict(nombre=v[0], desc=v[1]) for k, v in banco.TEMAS.items()},
        sel=sel, dev=dev, vf=vf, citas=citas, capciosas=capc, numeros=nums, senderos=send, parejas=banco.PAREJAS, crono=banco.CRONO,
        din=din, rompehielos=banco.ROMPEHIELOS, actividades=banco.ACTIVIDADES, cierres=banco.CIERRES,
        desfase=DESFASE, total_paginas=len(paginas),
    )
    os.makedirs(os.path.join(RAIZ, "datos"), exist_ok=True)
    with open(os.path.join(RAIZ, "datos", "banco.js"), "w", encoding="utf-8") as f:
        f.write("// Generado por herramientas/construir.py a partir de herramientas/banco.py. No editar a mano.\n")
        f.write("window.BANCO = " + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n")

    textos = [re.sub(r"[ \t]+", " ", pg["texto"]).strip() for pg in paginas]
    with open(os.path.join(RAIZ, "datos", "folleto.js"), "w", encoding="utf-8") as f:
        f.write("// Texto de cada página del PDF (índice 0 = página 1 del PDF), para el buscador. Generado.\n")
        f.write("window.FOLLETO = " + json.dumps(textos, ensure_ascii=False) + ";\n")

    os.makedirs(os.path.join(RAIZ, "api"), exist_ok=True)
    with open(os.path.join(RAIZ, "api", "_desarrollo.js"), "w", encoding="utf-8") as f:
        f.write("// Generado por herramientas/construir.py. No editar a mano.\n")
        f.write("export const DEV = " + json.dumps(
            [dict(ref=q["ref"], q=q["q"], claves=q["claves"], c=q["c"], p=q["p"]) for q in dev],
            ensure_ascii=False, indent=1) + ";\n")

    con = sum(1 for x in sel + dev + vf + citas + capc + send if x.get("hl"))
    print(f"Selección {len(sel)} · Desarrollo {len(dev)} · V/F {len(vf)} · Citas {len(citas)} · "
          f"Capciosas {len(capc)} · Parejas {len(banco.PAREJAS)} · Cronología {len(banco.CRONO)}")
    print(f"Citas resaltadas en el PDF: {con} de {len(sel + dev + vf + citas + capc + send)}")
    for a in avisos:
        print("  ⚠", a)


if __name__ == "__main__":
    main()
