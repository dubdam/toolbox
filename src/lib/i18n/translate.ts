import { messages, patterns, ui, type UiKey } from './en';

export const LANGS = ['es', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export type Vars = Record<string, string | number>;

export function asLang(raw: unknown): Lang {
	return raw === 'en' ? 'en' : 'es';
}

const exact: Record<string, string> = { ...messages, ...ui };

function lookup(text: string): string | null {
	if (Object.hasOwn(exact, text)) return exact[text]!;
	for (const [pattern, to] of patterns) {
		if (pattern.test(text)) return text.replace(pattern, to);
	}
	return null;
}

/** Spanish is the source text and doubles as the key. */
export function translateUi(lang: Lang, key: UiKey, vars: Vars = {}): string {
	const text = lang === 'en' ? ui[key] : key;
	return text.replace(/\{(\w+)\}/g, (full, name: string) => String(vars[name] ?? full));
}

/**
 * For text that arrives as data (server errors, job progress, tool names). "foto.png: no pude…" is
 * translated by halves; whatever isn't in the dictionary, like yt-dlp output, passes through as is.
 */
export function translateMessage(lang: Lang, text: string): string {
	if (lang === 'es') return text;
	const whole = lookup(text);
	if (whole !== null) return whole;
	const cut = text.indexOf(': ');
	if (cut < 0) return text;
	const head = text.slice(0, cut);
	const tail = text.slice(cut + 2);
	return `${lookup(head) ?? head}: ${translateMessage(lang, tail)}`;
}
