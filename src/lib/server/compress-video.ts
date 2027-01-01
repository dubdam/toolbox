import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { basename, extname, join, resolve } from 'node:path';
import {
	isVideoFile,
	type VideoQuality,
	type VideoResult,
	type VideoSize,
	type VideoUpload
} from '$lib/video-formats';
import { detectBinaries } from './binaries';
import { consume, CutError, parseFfmpegProgress, probePath } from './cut';
import { createJob, getJob, updateJob, type Job } from './jobs';
import { containedIn } from './safe-name';
import { wasSavedHere, windowsSafeName } from './save-dialog';
import { ensureStorage, toolDir } from './storage';

export class VideoError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'VideoError';
	}
}

const ENCODE: Record<VideoQuality, { crf: string; audio: string }> = {
	high: { crf: '20', audio: '160k' },
	balanced: { crf: '25', audio: '128k' },
	light: { crf: '30', audio: '96k' }
};

const running = new Map<string, { uploadId: string; proc: Bun.Subprocess; cancelled: boolean }>();

function videoRoot(): string {
	return resolve(join(toolDir('compress'), 'video'));
}

function uploadDir(uploadId: string): string | null {
	const dir = resolve(join(videoRoot(), uploadId));
	return containedIn(videoRoot(), dir) ? dir : null;
}

function ffmpegPath(): string | null {
	return detectBinaries().find((b) => b.name === 'ffmpeg')?.path ?? null;
}

async function removeDir(dir: string): Promise<void> {
	await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}

/** Writes the upload to disk as it arrives: a video can be larger than what fits in memory. */
export async function receiveVideo(
	body: ReadableStream<Uint8Array>,
	originalName: string
): Promise<VideoUpload> {
	if (!ffmpegPath()) throw new VideoError('instalá ffmpeg y recargá');
	const name = windowsSafeName(basename(originalName));
	if (!isVideoFile({ name, type: '' })) throw new VideoError('este formato de video no lo conozco');

	ensureStorage();
	const uploadId = randomUUID();
	const dir = uploadDir(uploadId)!;
	mkdirSync(dir, { recursive: true });
	const dest = join(dir, name);
	try {
		const writer = Bun.file(dest).writer();
		try {
			const reader = body.getReader();
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				writer.write(value);
				await writer.flush();
			}
		} finally {
			await writer.end();
		}
		const meta = await probePath(dest);
		if (!meta.hasVideo) throw new VideoError('el archivo no tiene video');
		return {
			uploadId,
			name,
			size: statSync(dest).size,
			duration: meta.duration,
			width: meta.width,
			height: meta.height
		};
	} catch (err) {
		await removeDir(dir);
		if (err instanceof CutError) throw new VideoError(err.message);
		throw err;
	}
}

function sourceFile(uploadId: string): string | null {
	const dir = uploadDir(uploadId);
	if (!dir || !existsSync(dir)) return null;
	const file = readdirSync(dir, { withFileTypes: true }).find((e) => e.isFile());
	return file ? join(dir, file.name) : null;
}

/** `size` caps the short side, so "720" means 720p for portrait video too. H.264 needs even sides. */
export function scaleFilter(size: VideoSize): string {
	if (size === 'original') return 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
	const cap = (side: string) => `trunc(min(${size},${side})/2)*2`;
	return `scale='if(gt(iw,ih),-2,${cap('iw')})':'if(gt(iw,ih),${cap('ih')},-2)'`;
}

export function encodeArgs(
	src: string,
	dest: string,
	quality: VideoQuality,
	size: VideoSize
): string[] {
	const { crf, audio } = ENCODE[quality];
	return [
		'-hide_banner', '-nostdin', '-y',
		'-i', src,
		'-map', '0:V:0', '-map', '0:a?', '-sn', '-dn',
		'-vf', scaleFilter(size),
		'-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-pix_fmt', 'yuv420p',
		'-c:a', 'aac', '-b:a', audio,
		'-movflags', '+faststart',
		'-progress', 'pipe:1', '-nostats',
		dest
	];
}

async function runVideo(
	jobId: string,
	uploadId: string,
	src: string,
	ffmpeg: string,
	quality: VideoQuality,
	size: VideoSize
): Promise<void> {
	const dir = join(uploadDir(uploadId)!, jobId);
	mkdirSync(dir, { recursive: true });
	const dest = join(dir, `${basename(src, extname(src))}-min.mp4`);

	const proc = Bun.spawn([ffmpeg, ...encodeArgs(src, dest, quality, size)], {
		stdout: 'pipe',
		stderr: 'pipe'
	});
	const entry = { uploadId, proc, cancelled: false };
	running.set(jobId, entry);
	updateJob(jobId, { status: 'running', message: 'comprimiendo…', progress: 0 });

	try {
		const { duration } = await probePath(src);
		let lastErr = '';
		await Promise.all([
			consume(proc.stdout, (line) => {
				const parsed = parseFfmpegProgress(line);
				if (!parsed || 'done' in parsed) return;
				const pct = Math.min(99, Math.round((parsed.us / 1_000_000 / duration) * 100));
				updateJob(jobId, { progress: pct });
			}),
			consume(proc.stderr, (line) => {
				if (line.trim()) lastErr = line;
			})
		]);
		const code = await proc.exited;
		if (entry.cancelled) {
			await removeDir(dir);
			updateJob(jobId, { status: 'error', message: 'cancelado' });
			return;
		}
		if (code !== 0 || !existsSync(dest)) {
			await removeDir(dir);
			throw new VideoError(lastErr.trim().slice(-400) || `ffmpeg salió ${code}`);
		}
		const smaller = statSync(dest).size < statSync(src).size;
		if (!smaller) await removeDir(dir);
		updateJob(jobId, {
			status: 'done',
			progress: 100,
			message: smaller ? 'listo' : 'no se pudo achicar',
			output_path: smaller ? dest : null
		});
	} finally {
		running.delete(jobId);
	}
}

export function startVideo(uploadId: string, quality: VideoQuality, size: VideoSize): Job {
	const src = sourceFile(uploadId);
	if (!src) throw new VideoError('no está el video, volvé a soltarlo');
	const ffmpeg = ffmpegPath();
	if (!ffmpeg) throw new VideoError('instalá ffmpeg y recargá');
	const job = createJob('compress');
	void runVideo(job.id, uploadId, src, ffmpeg, quality, size).catch((err) => {
		updateJob(job.id, {
			status: 'error',
			message: err instanceof Error ? err.message : 'falló la compresión'
		});
	});
	return job;
}

export async function cancelVideo(jobId: string): Promise<void> {
	const entry = running.get(jobId);
	if (!entry) return;
	entry.cancelled = true;
	entry.proc.kill();
	await entry.proc.exited;
}

export async function discardVideo(uploadId: string): Promise<void> {
	const dir = uploadDir(uploadId);
	if (!dir) return;
	const jobs = [...running].filter(([, e]) => e.uploadId === uploadId).map(([id]) => id);
	await Promise.all(jobs.map(cancelVideo));
	await removeDir(dir);
}

export function resolveVideoFile(jobId: string): string | null {
	const job = getJob(jobId);
	if (!job?.output_path || job.tool !== 'compress') return null;
	const target = resolve(job.output_path);
	if (!containedIn(videoRoot(), target) && !wasSavedHere(target)) return null;
	return existsSync(target) ? target : null;
}

export async function videoResult(jobId: string): Promise<VideoResult | null> {
	const file = resolveVideoFile(jobId);
	if (!file) return null;
	const { width, height } = await probePath(file);
	return { outputName: basename(file), outputBytes: statSync(file).size, width, height };
}
