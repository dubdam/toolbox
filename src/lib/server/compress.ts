import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import sharp, { type GifOptions, type Sharp } from 'sharp';
import { ensureStorage, toolDir } from './storage';

import {
	CONVERT_TARGETS,
	type ConvertTarget,
	type ImageQuality,
	type InputFormat,
	type OutputFormat
} from '$lib/image-formats';

export { CONVERT_TARGETS, type ConvertTarget, type InputFormat, type OutputFormat };
export type ImageFormat = OutputFormat;

export const MAX_WIDTH_LIMIT = 10000;

export interface CompressOptions {
	format?: ConvertTarget;
	maxWidth?: number;
	quality?: ImageQuality;
}

export interface CompressOk {
	originalName: string;
	outputName: string;
	outputPath: string;
	originalBytes: number;
	outputBytes: number;
	width: number;
	height: number;
	inputFormat: InputFormat;
	format: OutputFormat;
	keptOriginal: boolean;
}

export class CompressError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'CompressError';
	}
}

function ascii(buf: Uint8Array, start: number, end: number): string {
	return String.fromCharCode(...buf.slice(start, end));
}

export function sniffImage(buf: Uint8Array): InputFormat | null {
	if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
	if (buf.length >= 8 && ascii(buf, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
	if (buf.length >= 12 && ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 12) === 'WEBP') return 'webp';
	if (buf.length >= 6 && /^GIF8[79]a$/.test(ascii(buf, 0, 6))) return 'gif';
	if (buf.length >= 12 && ascii(buf, 4, 8) === 'ftyp' && /^avi[fs]$/.test(ascii(buf, 8, 12))) return 'avif';
	if (buf.length >= 4 && ['II*\0', 'MM\0*'].includes(ascii(buf, 0, 4))) return 'tiff';
	if (looksLikeSvg(buf)) return 'svg';
	return null;
}

function looksLikeSvg(buf: Uint8Array): boolean {
	const head = new TextDecoder('utf-8', { fatal: false })
		.decode(buf.slice(0, 2048))
		.replace(/^﻿/, '')
		.trimStart();
	if (!head.startsWith('<')) return false;
	return /<svg[\s>]/i.test(head);
}

export function safeBasename(name: string): string {
	const base = basename(name).replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^\.+/, '');
	return base || 'image';
}

const EXT: Record<OutputFormat, string> = {
	jpeg: '.jpg',
	png: '.png',
	webp: '.webp',
	avif: '.avif',
	gif: '.gif',
	tiff: '.tiff'
};

function outputName(originalName: string, format: OutputFormat, suffix: string): string {
	const safe = safeBasename(originalName);
	const stem = safe.replace(/\.[^.]+$/, '') || 'image';
	return `${stem}${suffix}${EXT[format]}`;
}

function uniquePath(dir: string, name: string): string {
	const ext = extname(name);
	const stem = name.slice(0, name.length - ext.length);
	let candidate = name;
	let n = 2;
	while (existsSync(join(dir, candidate))) {
		candidate = `${stem}-${n}${ext}`;
		n += 1;
	}
	return candidate;
}

export function resolveOutput(input: InputFormat, target: ConvertTarget): OutputFormat {
	if (target !== 'keep') return target;
	return input === 'svg' ? 'png' : input;
}

const QUALITY: Record<ImageQuality, Record<'jpeg' | 'png' | 'webp' | 'avif', number> & { gif: GifOptions }> = {
	high: { jpeg: 90, png: 95, webp: 90, avif: 72, gif: {} },
	balanced: { jpeg: 80, png: 80, webp: 80, avif: 60, gif: {} },
	light: { jpeg: 62, png: 50, webp: 60, avif: 45, gif: { dither: 0, interFrameMaxError: 10 } }
};

// TIFF output is lossless, so quality doesn't apply to it.
export function encode(image: Sharp, format: OutputFormat, quality: ImageQuality = 'balanced'): Sharp {
	const q = QUALITY[quality];
	switch (format) {
		case 'jpeg':
			return image.flatten({ background: '#ffffff' }).jpeg({ quality: q.jpeg, mozjpeg: true });
		case 'png':
			return image.png({ compressionLevel: 9, effort: 10, palette: true, quality: q.png });
		case 'webp':
			return image.webp({ quality: q.webp, effort: 6 });
		case 'avif':
			return image.avif({ quality: q.avif, effort: 6 });
		case 'gif':
			return image.gif(q.gif);
		case 'tiff':
			return image.tiff({ compression: 'lzw' });
	}
}

export async function compressImage(
	input: Uint8Array,
	originalName: string,
	outDir = toolDir('compress'),
	options: CompressOptions = {}
): Promise<CompressOk> {
	const inputFormat = sniffImage(input);
	if (!inputFormat) {
		throw new CompressError('solo imágenes: JPG, PNG, WebP, GIF, AVIF, TIFF o SVG (se mira el archivo, no la extensión)');
	}

	const target = options.format ?? 'keep';
	const format = resolveOutput(inputFormat, target);
	const maxWidth = options.maxWidth;
	const sameFormat = format === inputFormat;

	ensureStorage();
	mkdirSync(outDir, { recursive: true });

	const animated = format === 'gif' || format === 'webp';
	let image = sharp(input, { failOn: 'none', animated }).rotate();
	const meta = await image.metadata();
	const resized = Boolean(maxWidth && (inputFormat === 'svg' || (meta.width && maxWidth < meta.width)));
	if (resized) image = image.resize({ width: maxWidth, withoutEnlargement: inputFormat !== 'svg' });

	const encoded = await encode(image, format, options.quality)
		.toBuffer({ resolveWithObject: true })
		.catch((err: unknown) => {
			const detail = err instanceof Error ? err.message : '';
			throw new CompressError(`no pude leer la imagen${detail ? `: ${detail}` : ''}`);
		});

	const canKeep = sameFormat && !resized;
	const keptOriginal = canKeep && encoded.data.length >= input.length;
	const outBuf = keptOriginal ? Buffer.from(input) : encoded.data;
	const suffix = resized ? `-${encoded.info.width}w` : sameFormat ? '-min' : '';
	const name = uniquePath(outDir, outputName(originalName, format, suffix));
	const outputPath = join(outDir, name);
	writeFileSync(outputPath, outBuf);

	const frameHeight = encoded.info.pageHeight ?? encoded.info.height;

	return {
		originalName,
		outputName: name,
		outputPath,
		originalBytes: input.length,
		outputBytes: outBuf.length,
		width: encoded.info.width || meta.width || 0,
		height: frameHeight || meta.height || 0,
		inputFormat,
		format,
		keptOriginal
	};
}
