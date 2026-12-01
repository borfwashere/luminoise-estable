# Luminoise — versión estable

App de síntesis visual del ecosistema SISIFO. Toma una imagen, extrae su espectro de color y
mueve bloques por el canvas mientras un motor de audio generativo reacciona a los parámetros
de la imagen. Todo corre en el navegador, sin dependencias externas ni servidor en la nube.

## Ejecutar

Doble clic en `abrir.bat`, o servir la carpeta por HTTP:

```bash
python -m http.server 8766
```

y abrir `http://127.0.0.1:8766/`.

## Controles

| Control | Acción |
|---|---|
| **Play / Pause** | Arranca o detiene la animación y el audio |
| **Step** | Avanza un frame |
| **Reset** | Restaura parámetros y detiene |
| **Auto** | Cambia imagen y parámetros cada 33 s |
| **Audio on/off** | Silencia o reactiva el audio |
| **Full** | Pantalla completa |
| **Out** | Abre el canvas en una ventana aparte |
| **Rec** | Graba canvas + audio mezclado a vídeo |
| **← / →** | Cambia de imagen de `assets/fuente/` |
| **E** | Cicla los motores: arcade → neutro → experimental |

El deslizador `step` tiene un mínimo de 3.

## Motores de audio

- **arcade**: blips, stutter, pops, campanas y glitch; motor original.
- **neutro**: frases melódicas más suaves y sostenidas.
- **experimental**: basado en *The Robots* (Kraftwerk, 1978), 115 BPM fijos y patrones de
  batería/bajo extraídos de `assets/reference.mp3`. La voz está omitida; el motivo se toca
  como percusión metálica afinada. El registro armónico sale del espectro de la imagen.

En los tres motores el sonido se deriva de parámetros (paleta, saturación, foco, modo, fps y
semilla), no del desplazamiento de los bloques. El lecho continuo es tape hiss; el drone grave
de arcade y neutro queda al 35 %.

La pista de referencia y su análisis están en `references/perfil-the-robots.md`.

## Grabación

`Rec` usa `MediaRecorder` sobre el stream del canvas más un `MediaStreamAudioDestinationNode`
con la mezcla de audio. Cada grabación usa estado aislado, así que se puede grabar varias veces
seguidas. Botón único: Rec / Stop.

## Out

Abre una segunda ventana que copia píxeles del canvas principal (no vuelve a calcular el
espectro). Guarda su posición y tamaño en `localStorage`. El bucle de render corre también en un
temporizador de 33 ms, de modo que la imagen sigue actualizándose aunque la ventana principal
pierda el foco. En navegador los timers se ralentizan si la ventana llega a ocultarse; el
instalador Electron desactiva esa limitación con `backgroundThrottling: false`.

## Estructura

```
index.html            interfaz y toolbar
src/app.js            orquestación, controles, bucle y Out
src/audio.js          motores Web Audio y planificador
src/expose.js         render del canvas
src/optics.js         física de los bloques
src/beams.js          extracción de bloques desde el espectro
src/source.js         carga de imágenes y cuantización
src/color.js          utilidades de color
src/export.js         grabación de vídeo
src/ui.js             enlace de controles
styles/sisifo/        sistema de diseño SISIFO
assets/fuente/        imágenes navegables con ←/→
assets/reference.mp3  referencia del motor experimental
references/           análisis de la referencia
abrir.bat             lanzador en Windows
servidor.py           servidor local con cabeceras de seguridad
generar-standalone.py incrusta CSS e imágenes en un HTML autocontenido
aplicar-diseno.py     aplica la identidad SISIFO
```
