export interface SubtitleInfo {
	language?: string | null;
	subtitles?: Record<string, unknown> | null;
	automatic_captions?: Record<string, unknown> | null;
}

export interface SubtitlePick {
	lang: string;
	auto: boolean;
}

const PREFERRED = ['es', 'en'];

function base(lang: string): string {
	return lang.toLowerCase().split(/[-_]/)[0] ?? lang;
}

function findLang(keys: string[], wanted: string): string | undefined {
	return keys.find((k) => k === wanted) ?? keys.find((k) => base(k) === base(wanted));
}

/**
 * Manual subtitles beat auto captions. Within each, the video's own language wins
 * (auto captions in other languages are machine translations of it).
 */
export function pickSubtitle(info: SubtitleInfo): SubtitlePick | null {
	const manual = Object.keys(info.subtitles ?? {}).filter((k) => k !== 'live_chat');
	const auto = Object.keys(info.automatic_captions ?? {});
	const lang = info.language ?? null;

	if (lang) {
		const m = findLang(manual, lang);
		if (m) return { lang: m, auto: false };
	}
	for (const p of PREFERRED) {
		const m = findLang(manual, p);
		if (m) return { lang: m, auto: false };
	}
	if (manual[0]) return { lang: manual[0], auto: false };

	const orig = auto.find((k) => k.endsWith('-orig'));
	if (orig) return { lang: orig, auto: true };
	if (lang) {
		const a = auto.find((k) => k === lang);
		if (a) return { lang: a, auto: true };
	}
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
