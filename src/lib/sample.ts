import { countText, formatCount, formatReading } from './count';
import type { Lang } from './i18n/translate';
import { cleanUrl } from './urls';

export interface Fact {
	label: string;
	value: string;
	unit?: string;
}

const MEDIA_TIMEOUT_MS = 4000;

function bytes(n: number): Fact {
	if (n < 1024) return { label: 'peso', value: String(n), unit: 'B' };
	if (n < 1024 * 1024) return { label: 'peso', value: (n / 1024).toFixed(1), unit: 'KB' };
	if (n < 1024 * 1024 * 1024) return { label: 'peso', value: (n / (1024 * 1024)).toFixed(1), unit: 'MB' };
	return { label: 'peso', value: (n / (1024 * 1024 * 1024)).toFixed(2), unit: 'GB' };
}

function extension(name: string): string {
	const dot = name.lastIndexOf('.');
	return dot < 0 ? '' : name.slice(dot + 1).toUpperCase();
}

function clock(seconds: number): string {
	const s = Math.round(seconds);
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const pad = (n: number) => String(n).padStart(2, '0');
	return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

export function textFacts(text: string, lang: Lang): Fact[] {
	const stats = countText(text);
	return [
		{ label: 'palabras', value: formatCount(stats.words, lang) },
		{ label: 'caracteres', value: formatCount(stats.chars, lang) },
		{ label: 'lectura', value: formatReading(stats.readingMinutes, lang) }
	];
}

export function linkFacts(lines: string[]): Fact[] {
	const results = lines.map(cleanUrl);
	const tracking = results.reduce((n, r) => n + r.removed.length, 0);
	const facts: Fact[] = [];
	if (results.length === 1) {
		const host = results[0]!.host?.unicode;
		if (host) facts.push({ label: 'sitio', value: host });
	} else {
		facts.push({ label: 'links', value: String(results.length) });
	}
	facts.push({
		label: 'rastreo',
		value: tracking ? String(tracking) : 'no tiene',
		unit: tracking ? (tracking === 1 ? 'parámetro' : 'parámetros') : undefined
	});
	return facts;
}

async function imageSize(file: File): Promise<Fact | null> {
	try {
		const bitmap = await createImageBitmap(file);
		const fact = { label: 'tamaño', value: `${bitmap.width}×${bitmap.height}`, unit: 'px' };
		bitmap.close();
		return fact;
	} catch {
		return null;
	}
}

function mediaDuration(file: File): Promise<Fact | null> {
	return new Promise((resolve) => {
		const el = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio');
		const src = URL.createObjectURL(file);
		const finish = (fact: Fact | null) => {
			clearTimeout(timer);
			URL.revokeObjectURL(src);
			resolve(fact);
		};
		const timer = setTimeout(() => finish(null), MEDIA_TIMEOUT_MS);
		el.preload = 'metadata';
		el.onloadedmetadata = () =>
			finish(Number.isFinite(el.duration) ? { label: 'duración', value: clock(el.duration) } : null);
		el.onerror = () => finish(null);
		el.src = src;
	});
}

export async function fileFacts(files: File[]): Promise<Fact[]> {
	const total = files.reduce((n, f) => n + f.size, 0);
	if (files.length > 1) return [{ label: 'archivos', value: String(files.length) }, bytes(total)];

	const file = files[0]!;
	const facts: Fact[] = [];
	const ext = extension(file.name);
	if (ext) facts.push({ label: 'formato', value: ext });
	facts.push(bytes(file.size));
	let extra: Fact | null = null;
	if (file.type.startsWith('image/')) extra = await imageSize(file);
	else if (file.type.startsWith('audio/') || file.type.startsWith('video/')) extra = await mediaDuration(file);
	if (extra) facts.push(extra);
	return facts;
}
