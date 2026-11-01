import { formatClock } from './cut-time';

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

/** A piece of transcript and the second it starts at. */
export interface TimedText {
	start: number;
	text: string;
}

/** Joins caption rows into prose: a paragraph ends at a sentence once it is long enough. */
function toParagraphs(rows: TimedText[]): TimedText[] {
	const paragraphs: TimedText[] = [];
	let current: TimedText | null = null;
	for (const row of rows) {
		for (const word of row.text.split(' ')) {
			if (!word) continue;
			current = current ? { start: current.start, text: `${current.text} ${word}` } : { start: row.start, text: word };
			const sentenceEnd = /[.?!…]["')\]]?$/.test(word);
			if ((sentenceEnd && current.text.length >= PARAGRAPH_SOFT) || current.text.length >= PARAGRAPH_HARD) {
				paragraphs.push(current);
				current = null;
			}
		}
	}
	if (current) paragraphs.push(current);
	return paragraphs;
}

/** Plain prose, or each paragraph prefixed with `[m:ss]` (the format Recortar accepts). */
export function formatTranscript(rows: TimedText[], withTimes: boolean): string {
	return toParagraphs(rows)
		.map((p) => (withTimes ? `[${formatClock(p.start)}] ${p.text}` : p.text))
		.join('\n\n');
}

function vttSeconds(stamp: string): number {
	const parts = stamp.trim().split(':').map(Number);
	return parts.reduce((acc, n) => acc * 60 + n, 0);
}

/**
 * WebVTT cues as rows. YouTube auto captions repeat each line across rolling cues,
 * so a line emitted in the last few rows is skipped.
 */
export function parseVtt(vtt: string): TimedText[] {
	const rows: TimedText[] = [];
	for (const block of vtt.replace(/\r/g, '').split(/\n{2,}/)) {
		const lines = block.split('\n');
		const cueAt = lines.findIndex((r) => r.includes('-->'));
		if (cueAt === -1) continue;
		const start = vttSeconds(lines[cueAt]!.split('-->')[0]!);
		for (const line of lines.slice(cueAt + 1)) {
			const text = decodeEntities(line.replace(/<[^>]*>/g, ''))
				.replace(/\s+/g, ' ')
				.trim();
			if (!text || rows.slice(-3).some((r) => r.text === text)) continue;
			rows.push({ start, text });
		}
	}
	return rows;
}

export function vttToText(vtt: string, withTimes = false): string {
	return formatTranscript(parseVtt(vtt), withTimes);
}
