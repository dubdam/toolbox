export type ToolSlug =
	| 'download'
	| 'cut'
	| 'compress'
	| 'markdown'
	| 'transcribe'
	| 'metadata'
	| 'clipboard'
	| 'urls'
	| 'hash'
	| 'qr'
	| 'count';

export type BinaryName = 'yt-dlp' | 'ffmpeg' | 'ffprobe' | 'exiftool';

export interface BinaryStatus {
	name: BinaryName;
	path: string | null;
}

export type ToolGroup = 'media' | 'texto' | 'archivo' | 'generar';

export const toolGroups: { id: ToolGroup; label: string; deck: string }[] = [
	{ id: 'media', label: 'Bajar y cortar', deck: 'Video, audio, transcribir.' },
	{ id: 'texto', label: 'Texto', deck: 'Pegar, limpiar, contar, mirar markdown.' },
	{ id: 'archivo', label: 'Archivos', deck: 'Peso, metadatos, integridad.' },
	{ id: 'generar', label: 'Generar', deck: 'QR y lo que no entra en un archivo.' }
];

export interface ToolDef {
	slug: ToolSlug;
	href: `/${ToolSlug}`;
	name: string;
	short: string;
	blurb: string;
	group: ToolGroup;
	binaries: BinaryName[];
	needsNet: boolean;
}

export const tools: ToolDef[] = [
	{
		slug: 'download',
		href: '/download',
		name: 'Descargar y transcribir',
		short: 'Bajar y transcribir',
		blurb: 'Pegá un link de X o YouTube: video, audio o la transcripción. O soltá un archivo para transcribirlo.',
		group: 'media',
		binaries: ['yt-dlp', 'ffmpeg'],
		needsNet: true
	},
	{
		slug: 'cut',
		href: '/cut',
		name: 'Recortar',
		short: 'Recortar',
		blurb: 'Un fragmento de audio o video. 00:13:42–00:17:08 → MP3.',
		group: 'media',
		binaries: ['ffmpeg', 'ffprobe'],
		needsNet: false
	},
	{
		slug: 'clipboard',
		href: '/clipboard',
		name: 'Portapapeles',
		short: 'Portapapeles',
		blurb: 'Pegá texto copiado de Word, Notion o la web. Sale texto plano o Markdown, sin rastreo ni caracteres invisibles.',
		group: 'texto',
		binaries: [],
		needsNet: false
	},
	{
		slug: 'urls',
		href: '/urls',
		name: 'Limpiar URLs',
		short: 'URLs',
		blurb: 'Saca el rastreo de un link y te muestra qué llevaba. Sin salir a internet.',
		group: 'texto',
		binaries: [],
		needsNet: false
	},
	{
		slug: 'markdown',
		href: '/markdown',
		name: 'Markdown',
		short: 'Markdown',
		blurb: 'Abrí un .md o pegá con Ctrl+V. El texto a la izquierda, cómo se ve a la derecha.',
		group: 'texto',
		binaries: [],
		needsNet: false
	},
	{
		slug: 'count',
		href: '/count',
		name: 'Contar',
		short: 'Contar',
		blurb: 'Palabras, párrafos, caracteres. Pegá texto o soltá un .txt.',
		group: 'texto',
		binaries: [],
		needsNet: false
	},
	{
		slug: 'compress',
		href: '/compress',
		name: 'Comprimir',
		short: 'Comprimir',
		blurb: 'Bajar el peso de imágenes y videos, achicarlos o pasar una imagen a otro formato. Con el antes y el después.',
		group: 'archivo',
		binaries: ['ffmpeg', 'ffprobe'],
		needsNet: false
	},
	{
		slug: 'metadata',
		href: '/metadata',
		name: 'Metadatos',
		short: 'Metadatos',
		blurb: 'Ver y sacar GPS, cámara, fechas de foto, video y audio.',
		group: 'archivo',
		binaries: ['ffmpeg'],
		needsNet: false
	},
	{
		slug: 'hash',
		href: '/hash',
		name: 'Hash',
		short: 'Hash',
		blurb: 'SHA-256, SHA-512, BLAKE3. Archivo o texto. Comparar o verificar un hash publicado.',
		group: 'archivo',
		binaries: [],
		needsNet: false
	},
	{
		slug: 'qr',
		href: '/qr',
		name: 'QR',
		short: 'QR',
		blurb: 'Crear y leer QR en local. URL, Wi-Fi, contacto, Bitcoin, Lightning, Nostr…',
		group: 'generar',
		binaries: [],
		needsNet: false
	}
];

export function toolBySlug(slug: string): ToolDef | undefined {
	return tools.find((t) => t.slug === slug);
}

export function shortcutFor(index: number): string | null {
	if (index < 9) return String(index + 1);
	if (index === 9) return '0';
	return null;
}
