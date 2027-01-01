import { statSync } from 'node:fs';
import { basename, extname } from 'node:path';

const MIME: Record<string, string> = {
	'.mp4': 'video/mp4',
	'.m4v': 'video/mp4',
	'.mkv': 'video/x-matroska',
	'.webm': 'video/webm',
	'.mov': 'video/quicktime',
	'.avi': 'video/x-msvideo',
	'.mp3': 'audio/mpeg',
	'.wav': 'audio/wav',
	'.m4a': 'audio/mp4',
	'.aac': 'audio/aac',
	'.ogg': 'audio/ogg',
	'.opus': 'audio/ogg',
	'.flac': 'audio/flac',
	'.wma': 'audio/x-ms-wma'
};

export function mediaType(path: string): string {
	return MIME[extname(path).toLowerCase()] ?? 'application/octet-stream';
}

function parseRange(header: string, size: number): { start: number; end: number } | null {
	const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
	if (!m) return null;
	const [, from, to] = m;
	let start: number;
	let end: number;
	if (from === '') {
		const suffix = Number(to);
		if (!to || !Number.isFinite(suffix) || suffix <= 0) return null;
		start = Math.max(0, size - suffix);
		end = size - 1;
	} else {
		start = Number(from);
		end = to === '' ? size - 1 : Number(to);
	}
	if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
	end = Math.min(end, size - 1);
	if (start > end || start >= size) return null;
	return { start, end };
}

/** Sirve un archivo con soporte de Range: sin eso el player no puede saltar de posición. */
export function serveMedia(
	path: string,
	rangeHeader: string | null,
	disposition: 'inline' | 'attachment',
	filename = basename(path)
): Response {
	const size = statSync(path).size;
	const file = Bun.file(path);
	// Header values are Latin-1 only: the real name goes percent-encoded in filename*.
	const ascii = filename.replace(/[^\x20-\x7e]|["\\]/g, '_');
	const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
	const headers: Record<string, string> = {
		'content-type': mediaType(path),
		'accept-ranges': 'bytes',
		'cache-control': 'no-store',
		'content-disposition': `${disposition}; filename="${ascii}"; filename*=UTF-8''${encoded}`
	};

	if (rangeHeader) {
		const range = parseRange(rangeHeader, size);
		if (!range) {
			return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
		}
		const { start, end } = range;
		return new Response(file.slice(start, end + 1), {
			status: 206,
			headers: {
				...headers,
				'content-range': `bytes ${start}-${end}/${size}`,
				'content-length': String(end - start + 1)
			}
		});
	}

	return new Response(file, { status: 200, headers: { ...headers, 'content-length': String(size) } });
}
