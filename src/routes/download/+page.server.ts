import { fail } from '@sveltejs/kit';
import { join } from 'node:path';
import { z } from 'zod';
import { VIDEO_QUALITIES } from '$lib/download-url';
import { TRANSCRIBE_MODELS } from '$lib/transcribe-models';
import { DownloadError, resolveJobFile, startDownload } from '$lib/server/download';
import {
	resolveTranscriptFile,
	startTranscribe,
	startTranscribeUrl,
	TranscribeError
} from '$lib/server/transcribe';
import { openaiApiKey } from '$lib/server/env';
import { updateJob } from '$lib/server/jobs';
import { saveAction } from '$lib/server/save-dialog';
import { toolDir } from '$lib/server/storage';

const startSchema = z.object({
	url: z.string().min(1, 'pegá una URL'),
	kind: z.enum(['video', 'audio', 'none']),
	quality: z.enum(VIDEO_QUALITIES).catch('best'),
	transcript: z.literal('on').optional(),
	times: z.literal('on').optional(),
	source: z.enum(['subs', 'openai']).catch('subs'),
	model: z.enum(TRANSCRIBE_MODELS).catch('gpt-transcribe')
});

const jobIdSchema = z.string().uuid();

export function load() {
	return { hasOpenAI: Boolean(openaiApiKey()) };
}

function saveJob(
	data: FormData,
	tool: 'downloads' | 'transcribe',
	resolve: (id: string) => string | null
) {
	const jobId = jobIdSchema.safeParse(String(data.get('jobId') ?? ''));
	if (!jobId.success) return fail(400, { saveError: 'job inválido' });
	const id = jobId.data;
	return saveAction(resolve(id), {
		cleanupDir: join(toolDir(tool), id),
		onSaved: (dest) => updateJob(id, { output_path: dest })
	});
}

export const actions = {
	start: async ({ request }) => {
		const parsed = startSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) {
			return fail(400, { startError: parsed.error.issues[0]?.message ?? 'formulario inválido' });
		}
		const { url, kind, quality, source, model, transcript, times } = parsed.data;
		const wantsTranscript = kind === 'none' || transcript === 'on';
		try {
			const transcriptJobId = wantsTranscript
				? startTranscribeUrl(url, source, model, times === 'on').id
				: null;
			const jobId = kind === 'none' ? null : startDownload(url, kind, quality).id;
			return { jobId, transcriptJobId };
		} catch (err) {
			const known = err instanceof DownloadError || err instanceof TranscribeError;
			return fail(400, { startError: known ? err.message : 'no pude empezar' });
		}
	},

	transcribeFile: async ({ request }) => {
		const data = await request.formData();
		const file = data.get('file');
		const model = z.enum(TRANSCRIBE_MODELS).safeParse(data.get('model') ?? 'gpt-transcribe');
		if (!model.success) return fail(400, { fileError: 'modelo inválido' });
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { fileError: 'soltá un audio o video' });
		}
		try {
			const buf = new Uint8Array(await file.arrayBuffer());
			const withTimes = data.get('times') === 'on';
			return { transcriptJobId: startTranscribe(buf, file.name, model.data, withTimes).id };
		} catch (err) {
			return fail(400, { fileError: err instanceof TranscribeError ? err.message : 'no pude empezar' });
		}
	},

	save: async ({ request }) => saveJob(await request.formData(), 'downloads', resolveJobFile),

	saveTranscript: async ({ request }) =>
		saveJob(await request.formData(), 'transcribe', resolveTranscriptFile)
};
