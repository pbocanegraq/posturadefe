# Postura de Fe

Herramienta de estudio del folleto **«Postura de Fe»** del Departamento de Estudio de la Soka Gakkai Internacional de Panamá. Sirve para refrescar, una y otra vez, los conceptos que son la base del budismo de Nichiren Daishonin.

Contribución de **Paulino Bocanegra Quesada**, miembro de la SGI de Panamá.

Todo el contenido sale únicamente del folleto (`folleto/postura-de-fe.pdf`).

## Qué tiene

| Módulo | Qué hace |
|---|---|
| **Simulación** | 450 preguntas de selección (una o varias correctas) y 38 de desarrollo, por tema, con cronómetro o tiempo límite. Al revisar cada respuesta se ve el fragmento del folleto que la respalda y se puede abrir la página completa con el fragmento **resaltado en dorado**. |
| **Juegos** | Doce juegos: 🏅 Festival deportivo del estudio budista (duelo de equipos con moderador en pantalla grande: el equipo que pulsa primero su botón rojo, en el celular o en la pantalla, responde; correctas suman y equivocaciones restan, hay preguntas bonus y modo torneo con llaves hasta el campeón), Concurso en vivo para la reunión (equipos, cuenta regresiva, puntos por rapidez, rachas, tabla y podio), Relámpago (verdadero o falso), Ascenso a la Torre de los Tesoros, Completa la cita, Parejas del loto (memoria), Línea del tiempo, ¿Seguro? Preguntas capciosas, Diana de números (años y cantidades: puntos por cercanía), Palabra justa (escribir la palabra que falta, con letras de pista), Loto en pie (tres pétalos como vidas) y Cofres del tesoro (cada acierto abre un cofre sorpresa). Banco: 87 de verdadero o falso, 42 citas, 89 capciosas, 17 preguntas de números, 11 juegos de parejas y 19 sucesos en la línea del tiempo. Cada juego tiene su animación (el peregrino que sube la torre, el bambú que crece, la flecha que se clava en la diana, las fichas que se voltean, los pétalos que caen, los cofres que se abren…) y **todos se pueden jugar con PIN desde los celulares**. Cada juego tiene el botón **▶ ¿Cómo se juega?**, que muestra paso a paso, con una pantalla en miniatura y un dedo animado, cómo se juega. |
| **Senderos de oro** | Las 18 orientaciones de La nueva revolución humana (págs. 40-60), cada una en cuatro pasos: leer (página completa con la frase central resaltada), comprender, analizar (preguntas socráticas y «pensar, en parejas, compartir») y aplicar (conclusión personal y colectiva y determinación). Diario de estudio personal en PDF , guía para el círculo de estudio con roles rotativos y **Reunión en TV** (un televisor, 2 a 4 grupos, seis etapas con tiempos, lectura del texto transcrito a pantalla completa con párrafos numerados, letra A−/A+ y modo «un párrafo a la vez», conclusiones de cada grupo y acta en PDF). |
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

### Juegos con PIN desde los celulares

En el **Festival deportivo del estudio budista**, cada participante entra con el PIN, elige su equipo y recibe un botón rojo; el servidor registra quién pulsó primero. El moderador abre los pulsadores (barra espaciadora), marca correcta (C) o incorrecta (X) y pasa a la siguiente (N); los equipos sin celular pulsan con las teclas 1 a 8 o con los botones de la pantalla.

Cualquier juego se puede jugar tipo concurso con el botón **📱 Jugar con PIN (celulares)** (en «Concurso en vivo», con la opción **Cada quien con su celular**). Según el juego, en el celular se elige una opción, se desliza un número (Diana de números) o se escribe la palabra (Palabra justa). Algunos juegos tienen su propio modo: en ¿Seguro? cada quien apuesta (puntos dobles o −500), en Loto en pie cada quien tiene 3 pétalos y queda fuera al perderlos, y en Cofres del tesoro cada acierto abre un cofre sorpresa (puntos dobles, +500, un robo al primero o un cofre vacío).

La pantalla proyectada muestra un PIN de 6 números y un código QR; cada participante abre la app en su teléfono, toca **¿Te dieron un PIN?** (o entra directo a `tu-sitio/#unirse`), escribe el PIN y su nombre, y responde desde allí. La pantalla muestra cuántos respondieron, la distribución de respuestas, la cita del folleto, la carrera de posiciones y el podio; cada celular muestra si acertó, sus puntos, su racha y su puesto.

Este modo guarda las salas en una base de datos pequeña (Upstash for Redis, con plan gratuito). Para activarlo, una sola vez:

1. En Vercel, abre el proyecto → **Storage** → **Create Database** (o **Marketplace**) → **Upstash for Redis** → plan gratuito → conéctala al proyecto.
2. Vercel agrega solo las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`. Pulsa **Redeploy**.

Sin esa base de datos, el resto de la app funciona igual y el modo «Una pantalla, por equipos» sigue disponible. Las salas se borran solas a las 4 horas. Los celulares consultan la sala cada 1 a 1,5 segundos, así que un concurso de 20 minutos con 30 personas usa unas 30 000 operaciones de la base de datos.

## Cambiar o agregar preguntas

1. Edita `herramientas/banco.py`. Cada pregunta lleva su tema (`t`), la página impresa (`p`) y la cita textual del folleto (`c`), copiada tal cual.
2. Ejecuta:

   ```
   python3 herramientas/construir.py
   ```

   Necesita `pdftotext` (paquete poppler-utils). El comando busca cada cita en el PDF para resaltarla en la página y avisa si alguna no aparece tal cual. Regenera `datos/banco.js`, `datos/folleto.js` y `api/_desarrollo.js`.
3. Sube los cambios a GitHub y Vercel publica la nueva versión sola.

El texto de las orientaciones de Senderos de oro (para leerlo en el televisor) está en `herramientas/senderos_texto.json`, transcrito del PDF con `python3 herramientas/textos_senderos.py` (necesita pdfplumber). Se puede corregir a mano; luego ejecuta `construir.py`.

La página impresa N del folleto es la página N+5 del PDF (las cinco primeras son portada e índice). Las imágenes de las páginas están en `paginas/` y las ilustraciones en `img/`.

## Estructura

```
index.html            la app (una sola página)
css/estilo.css        diseño
js/app.js             lógica: simulación, juegos, dinámicas, folleto y visor de páginas
datos/                banco y texto del folleto (generados)
paginas/              las 65 páginas del PDF en imagen
img/                  ilustraciones
folleto/              el PDF original
api/evaluar.js        evaluación opcional con DeepSeek
api/sala.js           salas del concurso con PIN (Upstash Redis)
herramientas/         banco editable y script de construcción
```
