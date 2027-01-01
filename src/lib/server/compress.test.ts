import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import sharp from 'sharp';
import { compressImage, encode, resolveOutput, sniffImage } from './compress';

const te = new TextEncoder();

describe('sniffImage', () => {
	test('detects by magic bytes, not extension', () => {
		expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0x00]))).toBe('jpeg');
		expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png');
		expect(sniffImage(te.encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
		expect(sniffImage(te.encode('GIF89a\0\0'))).toBe('gif');
		expect(sniffImage(te.encode('\0\0\0\x1cftypavif\0\0\0\0'))).toBe('avif');
		expect(sniffImage(te.encode('II*\0\x08\0\0\0'))).toBe('tiff');
		expect(sniffImage(te.encode('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe('svg');
		expect(sniffImage(te.encode('<html><body>no</body></html>'))).toBeNull();
		expect(sniffImage(new Uint8Array([0x00, 0x00, 0x00, 0x00]))).toBeNull();
	});
});

describe('resolveOutput', () => {
	test('keep means same format, except svg which rasterizes to png', () => {
		expect(resolveOutput('jpeg', 'keep')).toBe('jpeg');
		expect(resolveOutput('webp', 'keep')).toBe('webp');
		expect(resolveOutput('svg', 'keep')).toBe('png');
		expect(resolveOutput('png', 'avif')).toBe('avif');
	});
});

describe('compressImage', () => {
	let dir: string;
	let png: Buffer;
	beforeAll(async () => {
		dir = mkdtempSync(join(tmpdir(), 'toolbox-compress-'));
		png = await sharp({
			create: { width: 120, height: 80, channels: 4, background: { r: 180, g: 40, b: 40, alpha: 0.5 } }
		})
			.png()
			.toBuffer();
	});
	afterAll(() => rmSync(dir, { recursive: true, force: true }));

	test.each(['jpeg', 'png', 'webp', 'avif', 'gif'] as const)('%s: lower quality weighs less', async (format) => {
		const size = 160;
		const px = Buffer.alloc(size * size * 3);
		for (let i = 0; i < px.length; i++) {
			const x = Math.floor(i / 3) % size;
			const y = Math.floor(i / 3 / size);
			px[i] = 128 + 90 * Math.sin(x / (25 + (i % 3) * 9)) * Math.cos(y / 31);
		}
		const photo = await sharp(px, { raw: { width: size, height: size, channels: 3 } }).tiff().toBuffer();
		const weigh = async (quality: 'high' | 'balanced' | 'light') =>
			(await encode(sharp(photo), format, quality).toBuffer()).length;
		const [high, balanced, light] = [await weigh('high'), await weigh('balanced'), await weigh('light')];
		expect(light).toBeLessThan(balanced);
		expect(balanced).toBeLessThanOrEqual(high);
	});

	test('writes a smaller png to the out dir', async () => {
		const result = await compressImage(png, 'photo.PNG', dir);
		expect(result.format).toBe('png');
		expect(result.inputFormat).toBe('png');
		expect(result.outputName).toBe('photo-min.png');
		expect(result.outputBytes).toBeLessThanOrEqual(result.originalBytes);
		expect(readFileSync(join(dir, result.outputName)).length).toBe(result.outputBytes);
		expect(sniffImage(readFileSync(join(dir, result.outputName)))).toBe('png');
	});

	test('converts png to webp and avif', async () => {
		const webp = await compressImage(png, 'photo.png', dir, { format: 'webp' });
		expect(webp.outputName).toBe('photo.webp');
		expect(webp.format).toBe('webp');
		expect(webp.keptOriginal).toBe(false);
		expect(sniffImage(readFileSync(join(dir, webp.outputName)))).toBe('webp');

		const avif = await compressImage(png, 'photo.png', dir, { format: 'avif' });
		expect(avif.outputName).toBe('photo.avif');
		expect(sniffImage(readFileSync(join(dir, avif.outputName)))).toBe('avif');
	});

	test('jpeg output flattens alpha and keeps dimensions', async () => {
		const jpg = await compressImage(png, 'photo.png', dir, { format: 'jpeg' });
		expect(jpg.outputName).toBe('photo.jpg');
		const meta = await sharp(readFileSync(join(dir, jpg.outputName))).metadata();
		expect(meta.format).toBe('jpeg');
		expect(meta.width).toBe(120);
		expect(meta.hasAlpha).toBe(false);
	});

	test('maxWidth shrinks and names by width, never enlarges a raster', async () => {
		const small = await compressImage(png, 'photo.png', dir, { format: 'webp', maxWidth: 60 });
		expect(small.width).toBe(60);
		expect(small.height).toBe(40);
		expect(small.outputName).toBe('photo-60w.webp');

		const same = await compressImage(png, 'photo.png', dir, { maxWidth: 500 });
		expect(same.width).toBe(120);
		expect(same.outputName).toMatch(/^photo-min(-\d+)?\.png$/);
	});

	test('svg rasterizes to png at the requested width', async () => {
		const svg = te.encode(
			'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="5"><rect width="10" height="5" fill="red"/></svg>'
		);
		const out = await compressImage(svg, 'logo.svg', dir, { maxWidth: 400 });
		expect(out.inputFormat).toBe('svg');
		expect(out.format).toBe('png');
		expect(out.width).toBe(400);
		expect(out.height).toBe(200);
		expect(out.outputName).toBe('logo-400w.png');
	});

	test('rejects non-images even with a .png name', async () => {
		await expect(compressImage(new Uint8Array([1, 2, 3, 4]), 'x.png', dir)).rejects.toThrow(/solo imágenes/);
	});
});
