import { describe, expect, test } from 'bun:test';
import { readCounter } from './detect';

const tools = (r: ReturnType<typeof readCounter>) => r?.offers.map((o) => `${o.tool}:${o.option ?? ''}`);

describe('readCounter', () => {
	test('youtube link offers download first', () => {
		const r = readCounter({ kind: 'text', text: 'https://www.youtube.com/watch?v=abc' });
		expect(r?.what).toBe('Link de YouTube');
		expect(tools(r)?.slice(0, 3)).toEqual(['download:video', 'download:audio', 'download:none']);
	});

	test('plain link offers clean and qr, no download', () => {
		const r = readCounter({ kind: 'text', text: 'https://example.com/?utm_source=x' });
		expect(tools(r)).toEqual(['urls:', 'qr:url']);
	});

	test('several links only clean', () => {
		const r = readCounter({ kind: 'text', text: 'https://a.com\nhttps://b.com' });
		expect(tools(r)).toEqual(['urls:']);
	});

	test('rich paste offers clipboard first', () => {
		const r = readCounter({ kind: 'text', text: 'hola', html: '<p>hola</p>' });
		expect(r?.offers[0]?.tool).toBe('clipboard');
	});

	test('long text has no qr', () => {
		const r = readCounter({ kind: 'text', text: 'a '.repeat(2000) });
		expect(tools(r)).not.toContain('qr:text');
	});

	test('png offers compress, metadata, qr read', () => {
		const r = readCounter({ kind: 'files', files: [{ name: 'x.png', type: 'image/png' }] });
		expect(tools(r)).toEqual(['compress:', 'compress:webp', 'metadata:', 'qr:read', 'hash:']);
	});

	test('svg offers rasterize first', () => {
		const r = readCounter({ kind: 'files', files: [{ name: 'logo.svg', type: 'image/svg+xml' }] });
		expect(tools(r)?.[0]).toBe('compress:png');
	});

	test('several images offer compress and convert', () => {
		const r = readCounter({
			kind: 'files',
			files: [
				{ name: 'a.webp', type: 'image/webp' },
				{ name: 'b.jpg', type: 'image/jpeg' }
			]
		});
		expect(tools(r)?.slice(0, 2)).toEqual(['compress:', 'compress:webp']);
	});

	test('video offers compress first, also mixed with images', () => {
		const mp4 = { name: 'a.mp4', type: 'video/mp4' };
		expect(tools(readCounter({ kind: 'files', files: [mp4] }))?.slice(0, 2)).toEqual(['compress:', 'download:file']);
		const mixed = readCounter({ kind: 'files', files: [mp4, { name: 'b.png', type: 'image/png' }] });
		expect(tools(mixed)).toEqual(['compress:', 'hash:']);
	});

	test('audio offers transcribe and cut', () => {
		const r = readCounter({ kind: 'files', files: [{ name: 'a.m4a', type: '' }] });
		expect(tools(r)?.slice(0, 2)).toEqual(['download:file', 'cut:']);
	});

	test('mixed files only hash', () => {
		const r = readCounter({
			kind: 'files',
			files: [
				{ name: 'a.png', type: 'image/png' },
				{ name: 'b.pdf', type: 'application/pdf' }
			]
		});
		expect(tools(r)).toEqual(['hash:']);
	});

	test('empty is null', () => {
		expect(readCounter({ kind: 'text', text: '  ' })).toBeNull();
	});
});
