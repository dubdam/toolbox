export interface SubtitleInfo {
	language?: string | null;
	subtitles?: Record<string, unknown> | null;
	automatic_captions?: Record<string, unknown> | null;
}

export interface SubtitlePick {
	lang: string;
	auto: boolean;
}

function base(lang: string): string {
	return lang.toLowerCase().split(/[-_]/)[0] ?? lang;
}

function findLang(keys: string[], wanted: string): string | undefined {
	return keys.find((k) => k === wanted) ?? keys.find((k) => base(k) === base(wanted));
}

/**
 * Only subtitles in the language the video is spoken in; anything else is a translation.
 * Null means "let OpenAI listen to the audio", which always yields the spoken language.
 */
export function pickSubtitle(info: SubtitleInfo): SubtitlePick | null {
	const manual = Object.keys(info.subtitles ?? {}).filter((k) => k !== 'live_chat');
	const auto = Object.keys(info.automatic_captions ?? {});
	// Videos with several audio tracks list one `-orig` per track.
	const origs = auto.filter((k) => k.endsWith('-orig'));
	const lang = info.language ?? null;

	if (lang) {
		const m = findLang(manual, lang);
		if (m) return { lang: m, auto: false };
		const o = origs.find((k) => base(k) === base(lang));
		if (o) return { lang: o, auto: true };
		const a = findLang(auto, lang);
		if (a) return { lang: a, auto: true };
		return null;
	}

	// Undeclared language: only trust an unambiguous original track.
	if (origs.length === 1) return { lang: origs[0]!, auto: true };
	if (origs.length === 0 && manual.length === 1) return { lang: manual[0]!, auto: false };
	return null;
}

function decodeEntities(text: string): string {
	return text
		.replace(/&nbsp;/g, ' ')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, '&');
}

const PARAGRAPH_SOFT = 500;
const PARAGRAPH_HARD = 900;

/** Joins caption rows into prose: a paragraph ends at a sentence once it is long enough. */
function toParagraphs(rows: string[]): string {
	const paragraphs: string[] = [];
	let current = '';
	for (const row of rows) {
		for (const word of row.split(' ')) {
			current = current ? `${current} ${word}` : word;
			const sentenceEnd = /[.?!…]["')\]]?$/.test(word);
			if ((sentenceEnd && current.length >= PARAGRAPH_SOFT) || current.length >= PARAGRAPH_HARD) {
				paragraphs.push(current);
				current = '';
			}
		}
	}
	if (current) paragraphs.push(current);
	return paragraphs.join('\n\n');
}

/**
 * WebVTT to plain text. YouTube auto captions repeat each line across rolling cues,
 * so a line emitted in the last few rows is skipped.
 */
export function vttToText(vtt: string): string {
	const rows: string[] = [];
	for (const block of vtt.replace(/\r/g, '').split(/\n{2,}/)) {
		const lines = block.split('\n');
		const cueAt = lines.findIndex((r) => r.includes('-->'));
		if (cueAt === -1) continue;
		for (const line of lines.slice(cueAt + 1)) {
			const text = decodeEntities(line.replace(/<[^>]*>/g, ''))
				.replace(/\s+/g, ' ')
				.trim();
			if (!text || rows.slice(-3).includes(text)) continue;
			rows.push(text);
		}
	}
	return toParagraphs(rows);
}
