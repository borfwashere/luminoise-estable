# Análisis: reference.mp3 (The Robots - Kraftwerk)

Fuente: Gemini (gemini-3-flash-preview) sobre `assets/reference.mp3`, con verificación
anti-alucinación: artista/título y BPM (115) coherentes entre análisis y control.
Mediciones locales: duración 220,1 s, BPM ~114, centro espectral ~1750 Hz, banda alta
(>=2 kHz) ~35 % tras los primeros 20 s, RMS 2177 -> ~7000 en los primeros 30 s.

## 1. Identidad
- Género/estilo: electronic / synth-pop / krautrock.
- BPM: 115. Tonalidad: si menor (B menor; el primer análisis dijo do menor, descartado por el
  análisis de croma local, que sitúa B/F# menor por encima de C menor). Duración: 03:40.
- Estructura: 0:00-0:16 intro (SFX, glissando, vocoder), 0:16-0:40 beat y bajo,
  0:40-0:50 tema principal, 0:50-0:59 variación, 1:00-1:16 transición con ruido,
  1:16-1:40 sección vocal, 1:40-2:05 reexposición, 2:05-2:14 break,
  2:14-2:38 vocal, 2:38-3:02 tema con filtros, 3:02-3:12 break,
  3:12-3:22 vocal en ruso, 3:22-3:46 outro/fade.

## 2. Armonía
- Progresión tónica Cm con movimientos a IV (Fm) y V (Gm).
- Tríadas menores puras, sin 7ª ni 9ª. Estética minimalista y robótica.
- Movimiento estático y funcional: la armonía es un bloque sobre el que se desarrollan las texturas.

## 3. Melodía
- Sintetizador analógico monofónico (tipo Minimoog).
- Frases cortas, repetitivas y matemáticas; evoluciona abriendo/cerrando la resonancia del filtro.
- Registro medio-alto, por encima de la mezcla sin ser estridente.

## 4. Bajo
- Onda cuadrada de pulso estrecho, muy percusivo. Rango 60-250 Hz.
- Rol de motor rítmico: corcheas constantes con articulación staccato marcada.
- Compresión fuerte y LPF con envolvente de caída rápida.

## 5. Ritmo y percusión
- 115 BPM rígido, sin swing (cuantización al 100 %), 4/4.
- Kick corto y "clicky" con poca cola de subgrave.
- Snare de ruido blanco filtrado con decaimiento muy corto.
- Hats cerrados y metálicos en contratiempos; percusiones electrónicas afinadas y latigazos sintéticos.

## 6. Textura y sound design
- Pocas capas muy definidas (economía de medios).
- Ruido para risers/fallers y percusión; la resonancia del filtro es el principal modulador de expresión.
- Reverb de placa corta y delays sincronizados sutiles; mezcla centrada, paneos discretos en FX/hats.

## 7. Dinamica y silencio
- Arco controlado, hipnosis mecánica, sin clímax emocional.
- Los silencios entre notas (staccato) son estructurales.
- Transiciones por barridos de ruido y cambios abruptos de sección.
- Nota: la medición local sí muestra un crecimiento de ~10 dB en los primeros 30 s y subidas
  periódicas; usar la medición para la envolvente de energía del motor.

## 8. Producción y EQ
- Rango dominante 500 Hz - 2 kHz (medición: ~45 % en medios, ~35 % en altos tras la intro).
- Saturación analógica de cinta, compresión de bus, carácter cálido pero preciso.

## 9. Síntesis replicable (Web Audio)
- Kick: sine 40->60 Hz, LPF 100 Hz, A 0.001 / D 0.1 / S 0 / R 0.1, ganancia 0.8.
- Snare: white noise, BPF 1 kHz Q 1.5, A 0.001 / D 0.08 / S 0 / R 0.08, ganancia 0.6.
- Bajo: square con PWM, LPF 400 Hz con resonancia ~20 %, A 0.005 / D 0.15 / S 0.2 / R 0.1, ganancia 0.7.
- Lead: saw + triangle una octava arriba, LPF variable 1-5 kHz con resonancia ~40 %,
  A 0.01 / D 0.3 / S 0.5 / R 0.2, vibrato LFO 5 Hz, ganancia 0.6.
- Portadora de vocoder: saw en acorde de Cm, banco de 10 BPF, envolvente según moduladora,
  delay 250 ms con feedback 15 %, ganancia 0.5.
- Noise sweep: white noise, LPF con corte modulado 100 Hz -> 10 kHz, A 2 / D 2 / S 1 / R 2, ganancia 0.3.

## 10. Patrones concretos (segundo análisis, usados por el motor experimental)

### Batería (barra de 16 pasos)
- Kick: `X---X---X---X---` (0, 4, 8, 12).
- Snare: `----X-------X---` (4, 12).
- Closed hat: pasos pares 0-14; ghost notes (velocity -30 %) en 2, 6, 10, 14.
- Open hat: `---X---X---X---X` (3, 7, 11, 15).

### Bajo
- Patrón: `X--X--X---X--X--` (0, 3, 6, 10, 13).
- Notas: B1, B2, A1, B1, D2 -> offsets 0, 0, -2, 0, +3 sobre la tónica.
- Staccato: gate 15-20 %, square + LPF 400 Hz, rango 62-123 Hz.

### Armonía
- Bm (i) - Em (iv) - F# (V) - Bm (i), cambio cada 2 compases (~4.17 s a 115 BPM).
- Triadas cerradas en octava 3-4; saw + LPF 1.2 kHz.

### Melodía
- Motivo B3-C#4-D4-F#4-E4-D4-C#4-B3 (offsets 0, 2, 3, 7, 5, 3, 2, 0) en corcheas.
- En la sección fuerte sube una octava y usa delay de 1/8 (~434 ms).

### Vocoder
- Frases en 0:17 y 1:10; sílabas en pasos 0 y 8; 16-32 bandas, portadora saw.

### Transiciones
- 0:00-0:16 barrido de ruido ascendente.
- 0:32 corte de silencio de 1/4 de nota.
- 1:08 riser de una octava en onda cuadrada.

### Mezcla (dB relativos)
- Kick -3, bajo -6, hats -14, lead -8, FX -12; master con compresión suave y sin reverb.

## 11. Inventario de elementos (descomposición final)

Ocho elementos distintos. El motor experimental implementa siete; la voz se omite.

| # | Elemento | Implementación |
|---|---|---|
| 1 | Kick | `scheduleKickExp`, pasos 0/4/8/12 |
| 2 | Snare/Clap | `scheduleSnareExp`, pasos 4/12 |
| 3 | Hi-hats | `scheduleHat`, pares con ghost y open en 3/7/11/15 |
| 4 | Bass synth | `scheduleBassExp`, patrón `X--X--X---X--X--` |
| 5 | Percusión afinada (sustituye al lead) | `schedulePercFxExp` con `EXP_MOTIF`, frecuencia original del lead |
| 6 | Vocoder/voz | OMITIDO (no se sintetiza) |
| 7 | Percusión FX metálica | `schedulePercFxExp`, pasos 7 y 15 de cada 2.ª barra, -12 dB |
| 8 | Sweep/Noise FX | `scheduleSweepExp` + `scheduleRiserExp` |

Fugas eliminadas del experimental: pops (`schedulePop`) y campanas (`scheduleBell`) quedan
gateados con `!p.exp` (siguen en arcade y neutro), y el vocoder `scheduleRobotExp` se eliminó.

