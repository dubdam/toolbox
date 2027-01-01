# toolbox

Caja de herramientas local: utilidades que reemplazan sitios ajenos (xdownload, TinyPNG, strippers de metadatos, transcripción). Corre en `http://127.0.0.1:3460`. El browser no habla con internet.

A local toolbox: replacements for third-party web utilities (xdownload, TinyPNG, metadata strippers, transcription). Runs at `http://127.0.0.1:3460`. The browser does not talk to the internet.

[MIT](LICENSE)

---

## Español

### Qué hace

| Herramienta | Para qué |
| --- | --- |
| Descargar y transcribir | Video, audio o transcripción desde un link de X o YouTube. También transcribe un archivo tuyo. |
| Recortar | Un fragmento de audio o video, en el mismo formato o a MP3, con reproductor para marcar inicio y fin. |
| Comprimir imágenes | JPG, PNG, WebP, GIF, AVIF, TIFF y SVG. Tres calidades, ancho máximo y conversión a WebP, AVIF, JPG o PNG. |
| Comprimir videos | MP4, MOV, MKV, WebM, AVI y otros, hasta 2 GB. Sale en MP4, con tres calidades y resolución máxima (1080p, 720p, 480p). |
| Metadatos | Ver y sacar GPS, cámara, fechas y software de fotos, videos y audios. |
| Portapapeles | Texto copiado de Word, Notion o la web a texto plano o Markdown limpio. |
| Limpiar URLs | Saca el rastreo de un link y muestra qué llevaba. |
| Markdown | Ver y editar un `.md`, con la vista previa al lado. |
| Contar | Palabras, párrafos, caracteres y tiempo de lectura. |
| Hash | SHA-256, SHA-512, BLAKE3, SHA-1 y MD5. Comparar archivos o verificar un hash publicado. |
| QR | Crear (link, texto, Wi-Fi, contacto, Bitcoin, Lightning, Nostr) y leer desde una imagen. |

En la portada pegás o soltás cualquier cosa y te ofrece las herramientas que sirven para eso. En Windows los archivos se guardan con el diálogo “Guardar como”; en macOS y Linux, como cualquier descarga del navegador. La interfaz está en español e inglés: se cambia con ES / EN, arriba a la derecha.

### Requisitos

- [Bun](https://bun.sh)
- `yt-dlp` y `ffmpeg` (con `ffprobe`) en PATH: bajar, recortar, comprimir videos y metadatos de video
- `exiftool` opcional (metadatos sin re-encodear fotos)
- `OPENAI_API_KEY` solo si usás transcripción

### Uso

```bash
bun install
# crear .env con OPENAI_API_KEY=... si vas a transcribir
bun run dev        # http://127.0.0.1:3460
bun test src
bun run check
```

El proceso **solo escucha en localhost**. No hay deploy ni nginx.

URL amigable (sin editar hosts): [http://toolbox.localhost:3460/](http://toolbox.localhost:3460/) — Chrome/Edge/Firefox resuelven `*.localhost` a `127.0.0.1`.

Para usarlo sin el modo desarrollo, en cualquier sistema: `bun run build` y después `bun run start`.

En Windows, desde el Explorador: doble click en `Abrir toolbox.cmd` (en esta carpeta). Arranca el server si hace falta y abre el browser.

Arranque al iniciar sesión de Windows:

```bash
bun run autostart      # tarea al logon + acceso en el Escritorio
bun run autostart:off  # sacarlo
```

Sigue siendo `127.0.0.1:3460`. No se publica a la LAN.

`.env` y `storage/` no van a git. En `storage/` quedan copias de trabajo: se puede borrar cuando quieras.

### Transcripción

Default `gpt-transcribe`. Opción `whisper-1`. El audio **sale a OpenAI**. El resto de las tools es offline, salvo yt-dlp al bajar.

---

## English

### What it does

| Tool | What for |
| --- | --- |
| Download and transcribe | Video, audio or transcript from an X or YouTube link. Also transcribes your own files. |
| Cut | A fragment of audio or video, same format or MP3, with a player to mark start and end. |
| Compress images | JPG, PNG, WebP, GIF, AVIF, TIFF and SVG. Three quality levels, maximum width, and conversion to WebP, AVIF, JPG or PNG. |
| Compress videos | MP4, MOV, MKV, WebM, AVI and others, up to 2 GB. Outputs MP4, with three quality levels and a maximum resolution (1080p, 720p, 480p). |
| Metadata | View and remove GPS, camera, dates and software from photos, videos and audio. |
| Clipboard | Text copied from Word, Notion or the web to plain text or clean Markdown. |
| Clean URLs | Strips tracking from a link and shows what it carried. |
| Markdown | View and edit a `.md` with a side-by-side preview. |
| Count | Words, paragraphs, characters and reading time. |
| Hash | SHA-256, SHA-512, BLAKE3, SHA-1 and MD5. Compare files or verify a published hash. |
| QR | Create (link, text, Wi-Fi, contact, Bitcoin, Lightning, Nostr) and read from an image. |

Paste or drop anything on the home page and it offers the tools that apply. On Windows, files are saved through the "Save as" dialog; on macOS and Linux, like any browser download. The interface comes in Spanish and English: switch with ES / EN, top right.

### Requirements

- [Bun](https://bun.sh)
- `yt-dlp` and `ffmpeg` (with `ffprobe`) on PATH: download, cut, video compression and video metadata
- `exiftool` optional (strip photo metadata without re-encoding)
- `OPENAI_API_KEY` only if you use transcription

### Usage

```bash
bun install
# create .env with OPENAI_API_KEY=... if you will transcribe
bun run dev        # http://127.0.0.1:3460
bun test src
bun run check
```

The process **listens on localhost only**. No deploy, no nginx.

To run it outside development mode, on any system: `bun run build`, then `bun run start`.

`.env` and `storage/` are gitignored. `storage/` holds working copies: delete it whenever you like.

### Transcription

Default `gpt-transcribe`. Option `whisper-1`. Audio **is sent to OpenAI**. Every other tool is offline, except yt-dlp when downloading.
