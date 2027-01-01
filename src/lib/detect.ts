import { allowedDownloadUrl } from './download-url';
import { IMAGE_EXTENSIONS } from './image-formats';
import type { ToolSlug } from './tools';
import { isVideoFile } from './video-formats';

export type Counter =
	| { kind: 'files'; files: { name: string; type: string }[] }
	| { kind: 'text'; text: string; html?: string };

export interface Offer {
	tool: ToolSlug;
	label: string;
	hint: string;
	option?: string;
}

export interface Reading {
	what: string;
	offers: Offer[];
}

const QR_MAX = 1200;

function isUrl(line: string): boolean {
	try {
		const u = new URL(line);
		return u.protocol === 'https:' || u.protocol === 'http:';
	} catch {
		return false;
	}
}

function ext(name: string): string {
	const dot = name.lastIndexOf('.');
	return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

function isImage(f: { name: string; type: string }): boolean {
	return f.type.startsWith('image/') || IMAGE_EXTENSIONS.includes(ext(f.name));
}

function isSvg(f: { name: string; type: string }): boolean {
	return f.type === 'image/svg+xml' || ext(f.name) === 'svg';
}

const toWebp: Offer = { tool: 'compress', label: 'Convertir a WebP', hint: 'o AVIF, JPG, PNG; achicar', option: 'webp' };

function isMedia(f: { name: string; type: string }): boolean {
	return (
		f.type.startsWith('audio/') ||
		f.type.startsWith('video/') ||
		['mp3', 'm4a', 'wav', 'ogg', 'opus', 'flac', 'mp4', 'mkv', 'webm', 'mov'].includes(ext(f.name))
	);
}

function isText(f: { name: string; type: string }): boolean {
	return f.type.startsWith('text/') || ['md', 'markdown', 'txt'].includes(ext(f.name));
}

const hashOffer: Offer = { tool: 'hash', label: 'Calcular hash', hint: 'SHA-256, BLAKE3, comparar' };

function readFiles(files: { name: string; type: string }[]): Reading {
	if (files.length > 1) {
		const offers: Offer[] = [];
		if (files.every(isImage)) {
			offers.push(
				{ tool: 'compress', label: 'Comprimir todas', hint: 'mismo formato, antes y después' },
				{ ...toWebp, label: 'Convertir todas a WebP' }
			);
		}
		if (files.some(isVideoFile) && files.every((f) => isVideoFile(f) || isImage(f))) {
			offers.push({ tool: 'compress', label: 'Comprimir todos', hint: 'menos peso, antes y después' });
		}
		offers.push({ tool: 'hash', label: 'Hash de todos', hint: 'y ver si son iguales' });
		return { what: `${files.length} archivos`, offers };
	}

	const f = files[0]!;
	const video = isVideoFile(f);
	if (video || isMedia(f)) {
		const shrink: Offer[] = video
			? [{ tool: 'compress', label: 'Comprimir', hint: 'menos peso, sale en MP4' }]
			: [];
		return {
			what: video ? 'Video' : 'Audio o video',
			offers: [
				...shrink,
				{ tool: 'download', label: 'Transcribir', hint: 'texto con OpenAI (el audio sale)', option: 'file' },
				{ tool: 'cut', label: 'Recortar', hint: 'un fragmento, a MP3 o igual' },
				{ tool: 'metadata', label: 'Ver y sacar metadatos', hint: 'fechas, GPS, software' },
				hashOffer
			]
		};
	}
	if (isImage(f)) {
		const offers: Offer[] = [];
		if (isSvg(f)) {
			offers.push({ tool: 'compress', label: 'Pasar a PNG', hint: 'o WebP, con el ancho que quieras', option: 'png' });
		} else {
			offers.push({ tool: 'compress', label: 'Comprimir', hint: 'menos peso, misma pinta' }, toWebp);
		}
		offers.push(
			{ tool: 'metadata', label: 'Ver y sacar metadatos', hint: 'GPS, cámara, fechas' },
			{ tool: 'qr', label: 'Leer QR', hint: 'si la imagen tiene uno', option: 'read' },
			hashOffer
		);
		return { what: 'Imagen', offers };
	}
	if (isText(f)) {
		return {
			what: 'Archivo de texto',
			offers: [
				{ tool: 'markdown', label: 'Abrir en Markdown', hint: 'ver y editar' },
				{ tool: 'count', label: 'Contar', hint: 'palabras, caracteres, lectura' },
				hashOffer
			]
		};
	}
	return { what: 'Archivo', offers: [hashOffer] };
}

function readText(text: string, html?: string): Reading {
	const lines = text
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);

	if (lines.length > 0 && lines.every(isUrl)) {
		const single = lines.length === 1 ? lines[0]! : null;
		const offers: Offer[] = [];
		if (single && allowedDownloadUrl(single)) {
			offers.push(
				{ tool: 'download', label: 'Bajar video', hint: 'MP4, elegís resolución', option: 'video' },
				{ tool: 'download', label: 'Bajar audio', hint: 'MP3', option: 'audio' },
				{ tool: 'download', label: 'Transcribir', hint: 'subtítulos o OpenAI', option: 'none' }
			);
		}
		offers.push({ tool: 'urls', label: 'Limpiar', hint: 'sin utm, fbclid, si=' });
		if (single) offers.push({ tool: 'qr', label: 'Hacer QR', hint: 'SVG o PNG', option: 'url' });
		const what = single
			? allowedDownloadUrl(single)
				? `Link de ${/youtu/.test(single) ? 'YouTube' : 'X'}`
				: 'Link'
			: `${lines.length} links`;
		return { what, offers };
	}

	const offers: Offer[] = [];
	if (html && /<[a-z][\s\S]*>/i.test(html)) {
		offers.push({ tool: 'clipboard', label: 'Limpiar formato', hint: 'a texto plano o Markdown' });
	}
	offers.push(
		{ tool: 'count', label: 'Contar', hint: 'palabras, caracteres, lectura' },
		{ tool: 'markdown', label: 'Abrir en Markdown', hint: 'ver y editar' }
	);
	if (!html && /https?:\/\//.test(text)) {
		offers.push({ tool: 'urls', label: 'Limpiar los links', hint: 'sin tracking' });
	}
	if (text.length <= QR_MAX) offers.push({ tool: 'qr', label: 'Hacer QR', hint: 'SVG o PNG', option: 'text' });
	offers.push(hashOffer);
	return { what: html ? 'Texto con formato' : 'Texto', offers };
}

export function readCounter(item: Counter): Reading | null {
	if (item.kind === 'files') return item.files.length ? readFiles(item.files) : null;
	if (!item.text.trim() && !item.html?.trim()) return null;
	return readText(item.text, item.html);
}
