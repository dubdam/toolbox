import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'bun:test';
import { toolGroups, tools } from '$lib/tools';
import { QR_ECC } from '$lib/qr';
import { QR_KIND_LABELS } from '$lib/qr-payload';
import { messages, ui } from './en';
import { translateMessage, translateUi } from './translate';

const known = (text: string) =>
	Object.hasOwn(messages, text) || Object.hasOwn(ui, text) || translateMessage('en', text) !== text;

function sources(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
		const path = join(dir, e.name);
		if (e.isDirectory()) return e.name === 'i18n' || e.name === 'ui' ? [] : sources(path);
		return /\.(ts|svelte)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [path] : [];
	});
}

// Identical in both languages.
const SAME = new Set(['URLs', 'Markdown', 'Hash', 'QR', 'URL', 'Wi-Fi', 'Email', 'SMS', 'WhatsApp', 'Bitcoin', 'Lightning', 'Nostr']);

// Never shown, or already handled for each language where they are used.
const INTERNAL = new Set([
	'Pasar a español',
	'menos de 1 min',
	'invalid punycode',
	', no hay archivo',
	'subtítulos',
	...toolGroups.map((g) => g.deck)
]);

describe('translate', () => {
	test('fills in values and keeps Spanish as the source', () => {
		expect(translateUi('es', '{n} invisibles', { n: 3 })).toBe('3 invisibles');
		expect(translateUi('en', '{n} invisibles', { n: 3 })).toBe('3 invisible');
		expect(translateMessage('es', 'recortando… 45%')).toBe('recortando… 45%');
	});

	test('translates server messages with values or a file name in front', () => {
		expect(translateMessage('en', 'recortando… 45%')).toBe('cutting… 45%');
		expect(translateMessage('en', 'yt-dlp salió 1, no hay archivo')).toBe('yt-dlp exited with 1, no file');
		expect(translateMessage('en', 'foto.png: no pude leer la imagen: bad header')).toBe(
			'foto.png: could not read the image: bad header'
		);
		expect(translateMessage('en', 'ERROR: [youtube] gone')).toBe('ERROR: [youtube] gone');
	});

	test('placeholders match in both languages', () => {
		const names = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
		for (const [es, en] of Object.entries(ui)) expect(names(en)).toEqual(names(es));
	});
});

describe('every text has an English version', () => {
	test('tools, groups and QR options', () => {
		const texts = [
			...tools.flatMap((t) => [t.name, t.short, t.blurb]),
			...toolGroups.map((g) => g.label),
			...Object.values(QR_KIND_LABELS),
			...QR_ECC.flatMap((e) => [e.name, e.when])
		];
		expect(texts.filter((t) => !SAME.has(t) && !known(t))).toEqual([]);
	});

	test('literals in errors, job messages, labels and hints', () => {
		const literal =
			/(?:Error\(|\b(?:message|label|hint|what|unit|value|\w*Error):? ?=? ?|error\(\d+, |\?\? |: )'([^'\n]+)'/g;
		const isText = (s: string) => /[áéíóúñ…]/.test(s) || (/[a-z]+ [a-z]+/.test(s) && !/[[\]-]/.test(s));
		const missing: string[] = [];
		for (const path of sources('src')) {
			for (const [, text] of readFileSync(path, 'utf8').matchAll(literal)) {
				if (isText(text!) && !INTERNAL.has(text!) && !known(text!)) missing.push(`${path}: ${text}`);
			}
		}
		expect(missing).toEqual([]);
	});
});
