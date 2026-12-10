# -*- coding: utf-8 -*-
"""Transcribe del PDF el texto de las orientaciones de «Senderos de oro» (págs. 40-60).

Uso:  python3 herramientas/textos_senderos.py   (requiere pdfplumber)

Escribe herramientas/senderos_texto.json: para cada orientación, una lista de bloques
  ["h", subtítulo] · ["p", párrafo, página impresa] · ["f", fuente]
El archivo se puede corregir a mano; construir.py lo incorpora a datos/banco.js.
"""
import json, os, re, statistics, sys
import pdfplumber

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "herramientas"))
import banco  # noqa: E402

PDF = os.path.join(RAIZ, "folleto", "postura-de-fe.pdf")
DESFASE = 5
# Título (en mayúsculas, como aparece en el PDF) con que empieza cada orientación.
INICIO = {
    "oracion": "LA ORACIÓN POR EL KOSEN", "bodisatvas": "¡PORQUE SON BODISATVAS", "tesoros": "CULTIVEMOS COMO LÍDERES",
    "proposito": "DISTINTAS PERSONAS", "sokagakkai": "¿QUE ES LA SOKA GAKKAI", "contienda": "LA CONTIENDA DEL KOSEN",
    "rugido": "¿QUÉ SIGNIFICA EL RUGIDO", "estricto": "EL CAMINO DEL MAESTRO", "kosenrufu": "¿QUÉ ES EL KOSEN RUFU",
    "shinichi": "¡YO SOY SHIN", "juramento": "¿QUÉ ES UN JURAMENTO", "soka": "COMO SE ORIGINA", "leon": "EL GRAN LEÓN",
    "mentor": "ACTITUD NEGLIGENTE", "aurora": "EN LA ADVERSIDAD", "vida": "EL BUDA ES LA VIDA", "maestro": "¿POR QUÉ TENER",
    "funciona": "¿POR QUÉ FUNCIONA",
}
FUENTE = re.compile(r"^(La nueva revolución humana|Disertación sobre)", re.I)


def capitalizar(t):
    """«LA ORACIÓN POR EL KOSEN RUFU» → «La oración por el kosen rufu» (respeta nombres propios comunes)."""
    t = t.lower()
    t = re.sub(r"^([¡¿“\"]?)(\w)", lambda m: m.group(1) + m.group(2).upper(), t)
    for n in ["Kosen Rufu", "Kosen-Rufu", "Soka Gakkai", "Soka", "Shin Ichi Yamamoto", "Último Día de la Ley", "Ley", "Buda"]:
        t = re.sub(re.escape(n), n, t, flags=re.I)
    return t


def bloques():
    """Recorre las págs. 40-60 y devuelve bloques en orden, uniendo los párrafos que siguen en la página siguiente."""
    out = []
    with pdfplumber.open(PDF) as pdf:
        for imp in range(40, 61):
            pg = pdf.pages[imp + DESFASE - 1]
            lines = [l for l in pg.extract_text_lines(strip=True) if l["text"].strip() != str(imp)]
            cuerpo = [l for l in lines if l["chars"][0]["size"] < 20]
            der = max(l["x1"] for l in cuerpo) if cuerpo else pg.width
            gaps = [b["top"] - a["top"] for a, b in zip(cuerpo, cuerpo[1:]) if 0 < b["top"] - a["top"] < 30]
            paso = statistics.median(gaps) if gaps else 20
            prev = None
            for l in lines:
                txt = re.sub(r"\s+", " ", l["text"]).strip()
                titulo = l["chars"][0]["size"] >= 20
                if titulo:
                    if out and out[-1][0] == "h" and prev is not None and prev["chars"][0]["size"] >= 20:
                        out[-1][1] += " " + txt
                    else:
                        out.append(["h", txt])
                elif FUENTE.match(txt):
                    out.append(["f", txt])
                elif out and out[-1][0] == "f" and len(txt) < 45 and not txt.endswith(":"):
                    out[-1][1] += ", " + txt  # la fuente a veces ocupa varias líneas
                else:
                    nuevo = (prev is None and not (out and out[-1][0] == "p" and out[-1][3])) \
                        or (prev is not None and (prev["chars"][0]["size"] >= 20 or l["top"] - prev["top"] > paso * 1.12
                                                  or FUENTE.match(prev["text"].strip())))
                    if nuevo or not out or out[-1][0] != "p":
                        out.append(["p", txt, imp, False])
                    else:
                        b = out[-1]
                        if prev is not None and prev["x1"] < der - 25:
                            b[1] += "\n" + txt  # línea corta: el folleto pasa a la línea siguiente (diálogos)
                        else:
                            b[1] = b[1][:-1] + txt if b[1].endswith("-") and not b[1].endswith(" -") else b[1] + " " + txt
                prev = l
            # ¿el último párrafo de la página sigue en la siguiente? (la línea llega al margen derecho)
            if out and out[-1][0] == "p" and prev is not None and prev["x1"] >= der - 25:
                out[-1][3] = True
            elif out and out[-1][0] == "p":
                out[-1][3] = False
    return out


def main():
    bl = bloques()
    res, act = {}, None
    for b in bl:
        if b[0] == "h":
            ini = next((k for k, v in INICIO.items() if b[1].upper().startswith(v)), None)
            if ini:
                act = ini; res[act] = []
                continue
            res[act].append(["h", capitalizar(b[1])])
        elif b[0] == "p":
            res[act].append(["p", b[1], b[2]])
        else:
            res[act].append(["f", b[1]])
    falt = [s["id"] for s in banco.SENDEROS if s["id"] not in res]
    if falt:
        sys.exit("Faltan orientaciones: " + ", ".join(falt))
    with open(os.path.join(RAIZ, "herramientas", "senderos_texto.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    for k, v in res.items():
        print(k, sum(1 for b in v if b[0] == "p"), "párrafos")


if __name__ == "__main__":
    main()
