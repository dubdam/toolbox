export type InputFormat = 'jpeg' | 'png' | 'webp' | 'gif' | 'avif' | 'tiff' | 'svg';
export type OutputFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'tiff';

export const CONVERT_TARGETS = ['keep', 'jpeg', 'png', 'webp', 'avif'] as const;
export type ConvertTarget = (typeof CONVERT_TARGETS)[number];

export const FORMAT_LABELS: Record<InputFormat, string> = {
	jpeg: 'JPG',
	png: 'PNG',
	webp: 'WebP',
	gif: 'GIF',
	avif: 'AVIF',
	tiff: 'TIFF',
	svg: 'SVG'
};

export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'tif', 'tiff', 'svg'];
