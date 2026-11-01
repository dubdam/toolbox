import { describe, expect, test } from 'bun:test';
import { pickSubtitle, vttToText } from './subtitles';

describe('pickSubtitle', () => {
	test('manual in the video language wins', () => {
		expect(
			pickSubtitle({
				language: 'es',
				subtitles: { en: [], 'es-419': [] },
				automatic_captions: { 'es-orig': [] }
			})
		).toEqual({ lang: 'es-419', auto: false });
	});

	test('a manual translation loses to auto captions in the spoken language', () => {
		expect(
			pickSubtitle({ language: 'de', subtitles: { en: [] }, automatic_captions: { 'de-orig': [] } })
		).toEqual({ lang: 'de-orig', auto: true });
	});

	test('only translations available: leave it to OpenAI', () => {
		expect(
			pickSubtitle({ language: 'de', subtitles: { en: [] }, automatic_captions: { en: [], es: [] } })
		).toBeNull();
	});

	test('ignores live chat', () => {
		expect(pickSubtitle({ subtitles: { live_chat: [] }, automatic_captions: {} })).toBeNull();
	});

	test('auto caption in the original language, not a translation', () => {
		expect(
			pickSubtitle({ language: 'es', subtitles: {}, automatic_captions: { en: [], 'es-orig': [], es: [] } })
		).toEqual({ lang: 'es-orig', auto: true });
	});

	test('several original tracks: the one in the declared language', () => {
		expect(
			pickSubtitle({
				language: 'es-US',
				subtitles: {},
				automatic_captions: { 'ar-orig': [], ar: [], 'en-orig': [], 'pt-orig': [], 'es-orig': [], es: [] }
			})
		).toEqual({ lang: 'es-orig', auto: true });
	});

	test('several original tracks, no declared language: ambiguous, leave it to OpenAI', () => {
		expect(
			pickSubtitle({ automatic_captions: { 'ar-orig': [], 'es-orig': [], 'en-orig': [] } })
		).toBeNull();
	});

	test('no declared language, a single original track', () => {
		expect(pickSubtitle({ subtitles: { en: [] }, automatic_captions: { 'pt-orig': [], en: [] } })).toEqual({
			lang: 'pt-orig',
			auto: true
		});
	});

	test('falls back to auto in the declared language', () => {
		expect(pickSubtitle({ language: 'es', automatic_captions: { en: [], es: [] } })).toEqual({
			lang: 'es',
			auto: true
		});
	});

	test('nothing usable', () => {
		expect(pickSubtitle({ language: null, subtitles: null, automatic_captions: { en: [] } })).toBeNull();
	});
});

describe('vttToText', () => {
	test('strips header, timings and inline tags', () => {
		const vtt = [
			'WEBVTT',
			'Kind: captions',
			'Language: es',
			'',
			'00:00:00.000 --> 00:00:02.000',
			'Hola <c.colorE5E5E5>a todos</c>',
			'',
			'00:00:02.000 --> 00:00:04.000',
			'Esto es &quot;toolbox&quot; &amp; más'
		].join('\n');
		expect(vttToText(vtt)).toBe('Hola a todos Esto es "toolbox" & más');
	});

	test('collapses YouTube rolling auto captions', () => {
		const vtt = [
			'WEBVTT',
			'',
			'00:00:00.000 --> 00:00:02.000 align:start position:0%',
			' ',
			'hoy<00:00:00.500><c> vamos</c><00:00:01.000><c> a</c><00:00:01.500><c> hablar</c>',
			'',
			'00:00:02.000 --> 00:00:02.010 align:start position:0%',
			'hoy vamos a hablar',
			' ',
			'',
			'00:00:02.010 --> 00:00:04.000 align:start position:0%',
			'hoy vamos a hablar',
			'de<00:00:02.500><c> inflación</c>'
		].join('\n');
		expect(vttToText(vtt)).toBe('hoy vamos a hablar de inflación');
	});

	test('breaks long text into paragraphs at sentence ends', () => {
		const cues = Array.from({ length: 20 }, (_, i) => {
			const s = String(i).padStart(2, '0');
			return `00:00:${s}.000 --> 00:00:${s}.900\nLa oración número ${i} es bastante larga para llenar el párrafo.`;
		});
		const paragraphs = vttToText(['WEBVTT', ...cues].join('\n\n')).split('\n\n');
		expect(paragraphs.length).toBeGreaterThan(1);
		for (const p of paragraphs.slice(0, -1)) expect(p).toMatch(/\.$/);
	});
});
