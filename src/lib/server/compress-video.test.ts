import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'bun:test';
import {
	cancelVideo,
	discardVideo,
	receiveVideo,
	resolveVideoFile,
	startVideo,
	VideoError,
	videoResult
} from './compress-video';
import { getJob } from './jobs';

const ffmpeg = Bun.which('ffmpeg');
const ready = Boolean(ffmpeg && Bun.which('ffprobe'));
const dir = mkdtempSync(join(tmpdir(), 'toolbox-video-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

async function sample(size: string, seconds: number, crf = '1'): Promise<ReadableStream<Uint8Array>> {
	const out = join(dir, `${size}-${seconds}-${crf}.mp4`);
	const proc = Bun.spawn(
		[
			ffmpeg!, '-y', '-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=25:duration=${seconds}`,
			'-f', 'lavfi', '-i', `sine=duration=${seconds}`,
			'-c:v', 'libx264', '-preset', 'ultrafast', '-crf', crf, '-pix_fmt', 'yuv444p', '-c:a', 'aac', out
		],
		{ stdout: 'ignore', stderr: 'ignore' }
	);
	expect(await proc.exited).toBe(0);
	return Bun.file(out).stream();
}

async function finish(jobId: string) {
	for (let i = 0; i < 200; i++) {
		const job = getJob(jobId);
		if (job?.status === 'done' || job?.status === 'error') return job;
		await Bun.sleep(100);
	}
	throw new Error('timed out');
}

describe.skipIf(!ready)('compress video', () => {
	test('shrinks portrait video with odd sides, capping the short side', async () => {
		const up = await receiveVideo(await sample('721x1281', 2), 'mi vídeo ñ.mov');
		try {
			expect(up.name).toBe('mi vídeo ñ.mov');
			const job = await finish(startVideo(up.uploadId, 'balanced', '480').id);
			expect(job.message).toBe('listo');
			const result = await videoResult(job.id);
			expect(result?.outputName).toBe('mi vídeo ñ-min.mp4');
			expect(result?.outputBytes).toBeLessThan(up.size);
			expect(result?.width).toBe(480);
			expect(result!.height! % 2).toBe(0);
		} finally {
			await discardVideo(up.uploadId);
		}
	}, 25_000);

	test('never upscales and keeps nothing when the result is heavier', async () => {
		const up = await receiveVideo(await sample('320x240', 2, '45'), 'chico.mp4');
		try {
			const job = await finish(startVideo(up.uploadId, 'high', '1080').id);
			expect(job.status).toBe('done');
			expect(job.output_path).toBeNull();
		} finally {
			await discardVideo(up.uploadId);
		}
	}, 25_000);

	test('cancel stops the encode and discard removes the upload', async () => {
		const up = await receiveVideo(await sample('1920x1080', 15, '20'), 'largo.mp4');
		const job = startVideo(up.uploadId, 'high', 'original');
		await Bun.sleep(300);
		await cancelVideo(job.id);
		expect((await finish(job.id)).message).toBe('cancelado');
		expect(resolveVideoFile(job.id)).toBeNull();
		await discardVideo(up.uploadId);
		expect(() => startVideo(up.uploadId, 'high', 'original')).toThrow(VideoError);
	}, 25_000);

	test('rejects something that is not a video', async () => {
		await expect(receiveVideo(new Blob(['hola']).stream(), 'x.mp4')).rejects.toThrow(VideoError);
		await expect(receiveVideo(new Blob(['hola']).stream(), 'x.txt')).rejects.toThrow(VideoError);
	});
});
