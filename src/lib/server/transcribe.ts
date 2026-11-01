import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import OpenAI, { toFile } from 'openai';
import { openaiApiKey } from './env';
import { createJob, getJob, updateJob, type Job } from './jobs';
import { detectBinaries } from './binaries';
import { containedIn } from './safe-name';
import { wasSavedHere, windowsSafeName } from './save-dialog';
import { ensureStorage, toolDir } from './storage';
import { allowedDownloadUrl } from '$lib/download-url';
import {
	formatTranscript,
	pickSubtitle,
	vttToText,
	type SubtitleInfo,
	type SubtitlePick
} from '$lib/subtitles';
import type { TranscribeModel } from '$lib/transcribe-models';

const MAX_BYTES = 24 * 1024 * 1024;

export class TranscribeError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'TranscribeError';
	}
}

function ffmpegPath(): string | null {
	return detectBinaries().find((b) => b.name === 'ffmpeg')?.path ?? null;
}

function ytdlpPath(): string | null {
	return detectBinaries().find((b) => b.name === 'yt-dlp')?.path ?? null;
}

function isVideoName(name: string): boolean {
	return ['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v'].includes(extname(name).toLowerCase());
}

async function runCli(cmd: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
	const proc = Bun.spawn(cmd, { stdout: 'pipe', stderr: 'pipe' });
	const [stdout, stderr, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited
	]);
	return { code, stdout, stderr };
}

function lastLine(text: string): string {
	return text.trim().split('\n').at(-1)?.trim() ?? '';
}

async function extractAudio(src: string, dest: string): Promise<void> {
	const ffmpeg = ffmpegPath();
	if (!ffmpeg) throw new TranscribeError('para video hace falta ffmpeg');
	const { code, stderr } = await runCli([
		ffmpeg,
		'-y',
		'-i',
		src,
		'-vn',
		'-ac',
		'1',
		'-ar',
		'16000',
		'-c:a',
		'libmp3lame',
		'-b:a',
		'64k',
		dest
	]);
	if (code !== 0 || !existsSync(dest)) {
		throw new TranscribeError(stderr.trim().slice(-400) || 'ffmpeg no pudo extraer audio');
	}
}

function writeTranscript(jobId: string, dir: string, stem: string, text: string, how: string): void {
	const outPath = join(dir, `${windowsSafeName(stem)}.txt`);
	writeFileSync(outPath, text, 'utf8');
	updateJob(jobId, {
		status: 'done',
		progress: 100,
		message: `listo · ${how}`,
		output_path: outPath
	});
}

async function transcribeWithOpenAI(
	jobId: string,
	dir: string,
	src: string,
	stem: string,
	model: TranscribeModel,
	withTimes: boolean,
	forceExtract: boolean
): Promise<void> {
	const key = openaiApiKey();
	if (!key) throw new TranscribeError('falta OPENAI_API_KEY en .env');

	let audioPath = src;
	const size = (await Bun.file(src).stat()).size;
	if (forceExtract || isVideoName(src) || size > MAX_BYTES) {
		updateJob(jobId, { status: 'running', progress: 40, message: 'extrayendo audio…' });
		const mp3 = join(dir, 'audio.mp3');
		await extractAudio(src, mp3);
		audioPath = mp3;
	}

	const audioSize = (await Bun.file(audioPath).stat()).size;
	if (audioSize > MAX_BYTES) {
		throw new TranscribeError(
			`el audio pesa ${(audioSize / (1024 * 1024)).toFixed(1)} MB; el límite de OpenAI es 25 MB (unos 50 minutos)`
		);
	}

	const client = new OpenAI({ apiKey: key });
	const filename = audioPath.endsWith('.mp3') ? 'audio.mp3' : basename(audioPath);
	const file = await toFile(createReadStream(audioPath), filename);

	if (withTimes) {
		// gpt-transcribe only answers json/text; whisper-1 is the model that returns segments.
		updateJob(jobId, { status: 'running', progress: 60, message: 'enviando a whisper-1 (con tiempos)…' });
		const res = await client.audio.transcriptions.create({
			file,
			model: 'whisper-1',
			response_format: 'verbose_json',
			timestamp_granularities: ['segment']
		});
		const rows = (res.segments ?? []).map((seg) => ({ start: seg.start, text: seg.text.trim() }));
		writeTranscript(jobId, dir, stem, formatTranscript(rows, true), 'whisper-1 con tiempos');
		return;
	}

	updateJob(jobId, { status: 'running', progress: 60, message: `enviando a ${model}…` });
	const res = await client.audio.transcriptions.create({
		file,
		model,
		response_format: 'json'
	});
	writeTranscript(jobId, dir, stem, res.text?.trim() ?? '', model);
}

function track(job: Job, run: () => Promise<void>): Job {
	void run().catch((err) => {
		updateJob(job.id, {
			status: 'error',
			message: err instanceof Error ? err.message : 'falló la transcripción'
		});
	});
	return job;
}

export function startTranscribe(
	buf: Uint8Array,
	originalName: string,
	model: TranscribeModel,
	withTimes: boolean
): Job {
	if (!openaiApiKey()) {
		throw new TranscribeError('falta OPENAI_API_KEY en .env');
	}
	ensureStorage();
	const job = createJob('transcribe');
	const dir = join(toolDir('transcribe'), job.id);
	mkdirSync(dir, { recursive: true });
	const ext = extname(originalName) || '.bin';
	const src = join(dir, `input${ext.toLowerCase()}`);
	writeFileSync(src, buf);
	updateJob(job.id, { status: 'queued', message: 'en cola', progress: 5 });
	const stem = basename(originalName, extname(originalName));
	return track(job, () => transcribeWithOpenAI(job.id, dir, src, stem, model, withTimes, false));
}

/** `subs`: the video's own subtitles when there are any, OpenAI otherwise. */
export type TranscriptSource = 'subs' | 'openai';

interface VideoInfo extends SubtitleInfo {
	title?: string;
}

function findFile(dir: string, test: (name: string) => boolean): string | null {
	const name = readdirSync(dir).find(test);
	return name ? join(dir, name) : null;
}

async function videoInfo(ytdlp: string, url: string): Promise<VideoInfo> {
	const { code, stdout, stderr } = await runCli([ytdlp, '-J', '--no-playlist', url]);
	if (code !== 0) throw new TranscribeError(lastLine(stderr) || 'yt-dlp no pudo leer el video');
	return JSON.parse(stdout) as VideoInfo;
}

async function fetchSubtitles(
	ytdlp: string,
	url: string,
	dir: string,
	pick: SubtitlePick,
	withTimes: boolean
): Promise<string> {
	const { code } = await runCli([
		ytdlp,
		'--no-playlist',
		'--skip-download',
		pick.auto ? '--write-auto-subs' : '--write-subs',
		'--sub-langs',
		pick.lang,
		'--sub-format',
		'vtt',
		'-o',
		join(dir, 'subs.%(ext)s'),
		url
	]);
	const vtt = findFile(dir, (n) => n.endsWith('.vtt'));
	if (code !== 0 || !vtt) return '';
	return vttToText(readFileSync(vtt, 'utf8'), withTimes);
}

async function downloadAudio(ytdlp: string, url: string, dir: string): Promise<string> {
	const args = [ytdlp, '--no-playlist', '-f', 'ba/b', '-o', join(dir, 'source.%(ext)s')];
	const ffmpeg = ffmpegPath();
	if (ffmpeg) args.push('--ffmpeg-location', dirname(ffmpeg));
	args.push(url);
	const { code, stderr } = await runCli(args);
	const src = findFile(dir, (n) => n.startsWith('source.') && !n.endsWith('.part'));
	if (code !== 0 || !src) {
		throw new TranscribeError(lastLine(stderr) || 'yt-dlp no pudo bajar el audio');
	}
	return src;
}

async function runTranscribeUrl(
	jobId: string,
	url: string,
	source: TranscriptSource,
	model: TranscribeModel,
	withTimes: boolean
): Promise<void> {
	const ytdlp = ytdlpPath();
	if (!ytdlp) throw new TranscribeError('no está yt-dlp en PATH');
	const dir = join(toolDir('transcribe'), jobId);

	updateJob(jobId, { status: 'running', progress: 10, message: 'leyendo el video…' });
	const info = await videoInfo(ytdlp, url);
	const stem = info.title || 'transcripcion';

	if (source === 'subs') {
		const pick = pickSubtitle(info);
		if (pick) {
			updateJob(jobId, { progress: 30, message: 'bajando subtítulos…' });
			const text = await fetchSubtitles(ytdlp, url, dir, pick, withTimes);
			if (text) {
				writeTranscript(jobId, dir, stem, text, pick.auto ? 'subtítulos automáticos' : 'subtítulos');
				return;
			}
		}
		if (!openaiApiKey()) {
			throw new TranscribeError('el video no tiene subtítulos y falta OPENAI_API_KEY para transcribirlo');
		}
		updateJob(jobId, { message: 'no hay subtítulos; uso OpenAI' });
	}

	updateJob(jobId, { progress: 20, message: 'bajando el audio…' });
	const src = await downloadAudio(ytdlp, url, dir);
	await transcribeWithOpenAI(jobId, dir, src, stem, model, withTimes, true);
}

export function startTranscribeUrl(
	rawUrl: string,
	source: TranscriptSource,
	model: TranscribeModel,
	withTimes: boolean
): Job {
	const url = allowedDownloadUrl(rawUrl);
	if (!url) throw new TranscribeError('solo URLs de YouTube o X (https)');
	if (!ytdlpPath()) throw new TranscribeError('instalá yt-dlp y recargá');
	if (source === 'openai' && !openaiApiKey()) throw new TranscribeError('falta OPENAI_API_KEY en .env');
	ensureStorage();
	const job = createJob('transcribe');
	mkdirSync(join(toolDir('transcribe'), job.id), { recursive: true });
	updateJob(job.id, { status: 'queued', message: 'en cola', progress: 5 });
	return track(job, () => runTranscribeUrl(job.id, url.toString(), source, model, withTimes));
}

export function resolveTranscriptFile(jobId: string): string | null {
	const job = getJob(jobId);
	if (!job?.output_path || job.tool !== 'transcribe') return null;
	const dir = resolve(join(toolDir('transcribe'), jobId));
	const target = resolve(job.output_path);
	if (!containedIn(dir, target) && !wasSavedHere(target)) return null;
	if (!existsSync(target)) return null;
	return target;
}

export function readTranscript(jobId: string): string | null {
	const path = resolveTranscriptFile(jobId);
	if (!path) return null;
	return readFileSync(path, 'utf8');
}
