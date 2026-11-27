# Seguimiento de la auditoría 001 (2026-11-27)

Adam aprobó todo con "ok, implementar". Dirección en `DESIGN.md`. Diales: ENERGY 1 / RHYTHM 1 / MOTION 1.

## Qué pasó con cada hallazgo

| # | Hallazgo | Estado |
| --- | --- | --- |
| 1 | Sin dirección de diseño | Resuelto: `DESIGN.md` |
| 2 | Raya larga en textos visibles | Resuelto: títulos de pestaña con "·", ayuda de Markdown, "0 min" en Contar |
| 3 | Contraste de la instrucción de la portada | Resuelto: gris pleno, 6,8:1 en claro y 6,7:1 en oscuro |
| 4 | Estados vacíos mudos | Resuelto: índice de herramientas en la portada; texto guía en las cajas de salida y en el QR |
| 5 | Íconos Lucide sin razón | Se quedan, con criterio escrito: solo glifo funcional |
| 6 | Tipografía sin razón | Se queda Plex, con razón escrita; la mono solo para datos |
| 7 | Resultado estéril | Resuelto: mesada y bandeja, lecturas, regla graduada, puestos numerados |
| 8 | Acento casi inexistente | Resuelto: naranja en la acción principal y en lo que está en proceso |
| 9 | Sin modo oscuro | Resuelto: claro y oscuro con botón; arranca según el sistema y recuerda la elección |
| 10 | Contar: nueve tarjetas iguales | Resuelto: "Palabras" grande, el resto en lista |
| 11 | QR y Descargar sin foco | Resuelto en QR (resistencia compacta, QR más grande). En Descargar el botón ya era grande; ahora además es el único naranja |
| 12 | Espacio sobrante | Resuelto: columna de 1280 px, mismo margen en todas las pantallas, dos columnas donde hay entrada y resultado |
| 13 | Foco inconsistente | Resuelto: tinta en todos lados |
| 14 | Nombres que no coinciden | Resuelto: "Bajar y transcribir", "Imágenes" |
| 15 | Atajos invisibles | Resuelto: el número se ve en el menú y en el índice |
| 16 | Rojo fuera de paleta | Resuelto |
| 17 | Restos sin uso | Resuelto: se borró `ToolStub.svelte`; los grupos ahora se muestran en la portada |

Además, fuera de la lista: se reescribió la jerga más visible ("payload", "Hashear", "strip", "re-encodear", "tracking") y se arregló un error que apareció al verificar: en Markdown la vista previa no se actualizaba al escribir, solo al abrir un archivo.

## Delivery Gate

### Bloque 1: reglas absolutas

- R-02 PASS: sin rayas largas en `src/routes`, `src/lib/components`, `tools.ts`, `detect.ts`, `sample.ts`, `count.ts` (búsqueda por texto).
- R-03 PASS: las 11 pantallas medidas a 390 px de ancho, ninguna desborda (ancho de documento 390). El menú superior se desliza a lo ancho sin barra visible.
- R-17, R-18, R-36, R-38 PASS: todos los números son medidos del archivo o texto del usuario; no hay testimonios ni afirmaciones.
- R-23 PASS: no se creó logo ni favicon.
- R-24 PASS: los 10 ítems del menú y los 10 del índice apuntan a rutas que existen.
- R-25 PASS: tinta sobre fondo 14,9:1 (claro) y 14,6:1 (oscuro); gris sobre fondo 6,8:1 y 7,5:1; tinta sobre naranja 6,8:1 y 7,6:1; rojo sobre fondo 5,5:1 y 7,3:1. Calculado desde los tokens.
- R-26 PASS con límites: ver R-35.
- R-27 PASS parcial: vacío y error cubiertos en todas; el estado de carga se vio en Imágenes ("Comprimiendo…"). No se vieron los de Descargar, Recortar y transcripción.
- R-28 PASS: no hay preguntas frecuentes.
- R-32 PASS: Tab recorre "Elegir archivo" y los links del índice con foco visible (anillo en botones, contorno de 2 px en links).
- R-33 PASS: todo escrito en el código fuente.
- R-34 PASS: claro y oscuro vistos en portada, Markdown (editor incluido), Imágenes, Metadatos y Hash.
- R-35 PASS parcial, con esta lista:
  - Portada, pegar link de YouTube: etiqueta "Link de YouTube / www.youtube.com / 2 parámetros" y 5 acciones.
  - Portada, elegir una imagen: miniatura y etiqueta "PNG / 3.5 MB / 1600×900 px".
  - Portada, "Calcular hash" con la imagen: abre /hash y muestra los 5 hashes.
  - Imágenes, subir PNG de 3,47 MB: "antes 3.47 MB, después 357.4 KB, ahorro 90%" y regla en 10%.
  - Metadatos, subir PNG: lista de campos y botón "Sacar metadatos".
  - URLs, pegar link con rastreo: link limpio y "Se sacó: utm_source, si".
  - QR, escribir URL: aparece el QR de 29×29.
  - Contar, escribir texto: "Palabras 8".
  - Markdown, escribir: la vista previa se actualiza.
  - Botón de tema: cambia entre claro y oscuro.
  - Consola del navegador: sin errores.
  - **No probado:** bajar un video, transcribir, recortar, y los botones "Guardar como…" (abren un diálogo de Windows en la pantalla de Adam). Portapapeles se vio vacío, sin pegar contenido con formato.
- R-37 PASS: dirección cargada desde `DESIGN.md`.

### Bloque 2: técnica con razón escrita

- R-01, R-07, R-09, R-10, R-12, R-13, R-22 PASS: sin degradados, fondos con trama, insignias decorativas, vidrio, sombras, brillos ni ilustraciones.
- R-04 PASS: razón escrita en `DESIGN.md`.
- R-06 PASS: razón escrita en `DESIGN.md`.
- R-08 PASS: las flechas que quedan son contenido ("PNG → WebP", "inicio → fin").
- R-14 PASS: en Contar, "Palabras" domina y el resto es lista.
- R-19 PASS: solo transiciones de estado y el avance de la regla; coincide con MOTION 1.

### Bloque 3: vida

- Diales declarados: sí.
- Coherencia con los diales: sí, todas las pantallas comparten estructura (RHYTHM 1).
- Un foco por pantalla: la bandeja en la portada, el botón naranja en cada herramienta.
- Espacio como estructura: dos columnas entrada / resultado.
- Un acento: naranja, solo acción principal y proceso.
- Motivo propio: la lectura de instrumento y la regla graduada.
- Design Read: herramienta local de utilidades para una persona, lenguaje de laboratorio minimalista, ENERGY 1 / RHYTHM 1 / MOTION 1.

### Bloque 4: oficio

- C-1 a C-5 PASS con el límite de R-35.
- R-05, R-11, R-15, R-16, R-21, R-29, R-30, R-31 PASS.
- R-20: mejoró, pero lo juzga Adam.
