# DESIGN: toolbox

> Dirección de diseño. La primera parte son respuestas de Adam (2026-11-27). La segunda son decisiones tomadas al implementar, que Adam aprobó en bloque con "ok, implementar" y puede corregir.

## De Adam

- **Identidad:** si toolbox fuera un lugar físico, es un laboratorio.
- **Carácter:** tendiendo a lo minimalista.
- **Color de base:** gris cálido en claro, no blanco puro. En oscuro, negro neutro, sin tinte marrón.
- **Toque:** más techie.
- **Tema:** claro y oscuro, los dos, con un control para cambiar.
- **Referencias:** ninguna por ahora.

## Diales

Dial: ENERGY 1 / RHYTHM 1 / MOTION 1

Deducidos de "tendiendo a lo minimalista". El único movimiento es el cambio de estado de un control y el avance de una barra de progreso.

## Qué significa "laboratorio" en la pantalla

- **Mesada y bandeja.** El fondo es gris cálido parejo (`--background`). Donde se trabaja (pegar, soltar, escribir) la superficie es más clara (`--card`). No hay sombras: la diferencia de plano la da el tono.
- **Medir es el gesto propio.** Todo lo que entra se mide y se muestra como lectura de instrumento: rótulo chico arriba, valor en monoespaciada, unidad chica al lado (`Reading.svelte`). En la portada, lo que pegás o soltás recibe su etiqueta de muestra con lo medido (sitio y rastreo de un link; formato, peso y tamaño de una imagen; duración de un audio; palabras de un texto).
- **Regla graduada.** El progreso y la comparación de pesos se leen sobre una regla con marcas cada 10% (`Gauge.svelte`).
- **Puestos numerados.** Cada herramienta tiene su número, que es también su atajo de teclado (1 a 0, y "/" para la portada).
- **Barra de estado.** Al pie, en monoespaciada: la dirección donde corre y el estado real de los programas que las herramientas necesitan (hoy yt-dlp, ffmpeg y ffprobe).
- **Rótulos en monoespaciada** para las etiquetas de las lecturas y los nombres de grupo. Bordes de radio chico.
- **Sin disfraz.** Nada de matraces, cuadrículas de fondo ni estética de terminal.

## Color

- **Tinta y grises cálidos** para todo el texto y los bordes.
- **Una sola señal: naranja** (`--signal`). Se usa en la acción principal de cada pantalla y en lo que está en proceso (barra de progreso, zona de soltar activa). Nada más lleva color. Razón: sobre gris cálido lee como la luz piloto de un instrumento. El texto sobre naranja va siempre en tinta oscura (6,8:1); blanco sobre naranja no alcanza el contraste mínimo.
- **Selección no es acción:** la opción elegida en un selector va en tinta, no en naranja.
- **Foco de teclado en tinta**, igual en todas las pantallas.
- **Rojo** solo para errores y datos sensibles.
- El QR se muestra siempre negro sobre blanco, también en tema oscuro: un QR invertido no lo leen todos los lectores.

## Tipografía

- **IBM Plex Sans** para la interfaz y la prosa. Razón: nació como tipografía de una empresa de instrumentos y máquinas; es sobria sin ser anónima.
- **IBM Plex Mono** solo para datos: medidas, nombres de archivo, links, hashes, tiempos, atajos. Nunca para títulos ni texto corrido.

## Íconos

Lucide, solo como glifo funcional dentro de un control (copiar, guardar, subir, tema). No se usan como adorno de sección. Razón: el trazo fino acompaña el peso de Plex y no compite con las lecturas.

## Abierto

- **Referencias visuales:** Adam no tiene todavía; si aparecen, se revisa lo de arriba.
- **Naranja:** quedó porque Adam no pidió cambiarlo. Es la decisión más fácil de revertir (un token).
- **Favicon y logo:** no hay. No se generan sin pedido.
