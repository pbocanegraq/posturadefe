# Postura de Fe

Herramienta de estudio del folleto **«Postura de Fe»** del Departamento de Estudio de la Soka Gakkai Internacional de Panamá. Sirve para refrescar, una y otra vez, los conceptos que son la base del budismo de Nichiren Daishonin.

Contribución de **Paulino Bocanegra Quesada**, miembro de la SGI de Panamá.

Todo el contenido sale únicamente del folleto (`folleto/postura-de-fe.pdf`).

## Qué tiene

| Módulo | Qué hace |
|---|---|
| **Simulacro** | 198 preguntas de selección (una o varias correctas) y 17 de desarrollo, por tema, con cronómetro o tiempo límite. Al revisar cada respuesta se ve el fragmento del folleto que la respalda y se puede abrir la página completa con el fragmento **resaltado en dorado**. |
| **Juegos** | Concurso en vivo para la reunión (equipos, cuenta regresiva, puntos por rapidez, rachas, tabla y podio), Relámpago (verdadero o falso), Ascenso a la Torre de los Tesoros, Completa la cita, Parejas del loto (memoria), Línea del tiempo y ¿Seguro? Preguntas capciosas. Cada juego tiene su animación (el peregrino que sube la torre, el bambú que crece, la carrera de equipos…). |
| **Dinámicas** | Genera el plan de una reunión según tema, duración, tamaño del grupo, participantes y formato: apertura, rompehielo, lectura del folleto, diálogo, actividad y determinación. Se copia, se comparte por WhatsApp o se imprime. |
| **Folleto** | Las 60 páginas con índice, buscador de palabras y enlace al PDF original. El diagrama del Gohonzon (pág. 14) se muestra completo, girado para leerse y ampliado. |

El avance por tema y los récords de los juegos se guardan en el navegador de cada persona (no se envían a ningún servidor).

## Publicarlo en Vercel

1. Entra a https://vercel.com con tu cuenta de GitHub.
2. **Add New… → Project**, elige el repositorio `posturadefe` y pulsa **Import**.
3. No hace falta cambiar nada: es un sitio estático. Pulsa **Deploy**.
4. En un minuto tendrás una dirección como `https://posturadefe.vercel.app`.

### Evaluación automática de las preguntas de desarrollo (opcional)

Igual que en el simulador de Grado 3, las preguntas de desarrollo pueden evaluarse con DeepSeek. Si no se configura, la página muestra los puntos clave del folleto y cada persona se autoevalúa (Sí, En parte, No).

Para activarla: en Vercel, **Settings → Environment Variables**, agrega `DEEPSEEK_API_KEY` con tu llave y pulsa **Redeploy**. Opcionales: `LIMITE_POR_HORA` (por defecto 20) y `DEEPSEEK_MODEL` (por defecto `deepseek-chat`). La llave solo se escribe en Vercel, nunca en el código.

## Cambiar o agregar preguntas

1. Edita `herramientas/banco.py`. Cada pregunta lleva su tema (`t`), la página impresa (`p`) y la cita textual del folleto (`c`), copiada tal cual.
2. Ejecuta:

   ```
   python3 herramientas/construir.py
   ```

   Necesita `pdftotext` (paquete poppler-utils). El comando busca cada cita en el PDF para resaltarla en la página y avisa si alguna no aparece tal cual. Regenera `datos/banco.js`, `datos/folleto.js` y `api/_desarrollo.js`.
3. Sube los cambios a GitHub y Vercel publica la nueva versión sola.

La página impresa N del folleto es la página N+5 del PDF (las cinco primeras son portada e índice). Las imágenes de las páginas están en `paginas/` y las ilustraciones en `img/`.

## Estructura

```
index.html            la app (una sola página)
css/estilo.css        diseño
js/app.js             lógica: simulacro, juegos, dinámicas, folleto y visor de páginas
datos/                banco y texto del folleto (generados)
paginas/              las 65 páginas del PDF en imagen
img/                  ilustraciones
folleto/              el PDF original
api/evaluar.js        evaluación opcional con DeepSeek
herramientas/         banco editable y script de construcción
```
