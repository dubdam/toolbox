import { fail } from '@sveltejs/kit';
import { existsSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { z } from 'zod';
import {
	compressImage,
	CompressError,
	CONVERT_TARGETS,
	MAX_WIDTH_LIMIT,
	type CompressOk
} from '$lib/server/compress';
import { resolveVideoFile } from '$lib/server/compress-video';
import { updateJob } from '$lib/server/jobs';
import { IMAGE_QUALITIES } from '$lib/image-formats';
import { saveAction } from '$lib/server/save-dialog';
import { containedIn } from '$lib/server/safe-name';
import { toolDir } from '$lib/server/storage';

const nameSchema = z
	.string()
	.min(1)
	.max(200)
	.regex(/^[a-zA-Z0-9._-]+$/);

const optionsSchema = z.object({
	format: z.enum(CONVERT_TARGETS).default('keep'),
	quality: z.enum(IMAGE_QUALITIES).default('balanced'),
	maxWidth: z.coerce.number().int().min(16).max(MAX_WIDTH_LIMIT).optional()
});

const EMPTY_MSG = 'soltá o elegí una imagen';

export type CompressView = Omit<CompressOk, 'outputPath'>;

export const actions = {
	compress: async ({ request }) => {
		const data = await request.formData();
		const files = data.getAll('images');
		if (files.length === 0) {
			return fail(400, { message: EMPTY_MSG });
		}

		const rawWidth = String(data.get('maxWidth') ?? '').trim();
		const parsed = optionsSchema.safeParse({
			format: data.get('format') ?? 'keep',
			quality: data.get('imageQuality') ?? 'balanced',
			maxWidth: rawWidth === '' ? undefined : rawWidth
		});
		if (!parsed.success) {
			return fail(400, { message: `ancho máximo: un entero entre 16 y ${MAX_WIDTH_LIMIT}` });
		}
		const options = parsed.data;

		const results: CompressView[] = [];
		const errors: string[] = [];

		for (const file of files) {
			if (!(file instanceof File) || file.size === 0) continue;
			const buf = new Uint8Array(await file.arrayBuffer());
			try {
				const { outputPath: _omit, ...view } = await compressImage(
					buf,
					file.name,
					toolDir('compress'),
					options
				);
				results.push(view);
			} catch (err) {
				const msg = err instanceof CompressError ? err.message : 'no pude procesar la imagen';
				errors.push(`${file.name}: ${msg}`);
			}
		}

		if (results.length === 0) {
			return fail(400, { message: errors[0] ?? EMPTY_MSG });
		}

		return { results, errors };
	},

	save: async ({ request }) => {
		const data = await request.formData();
		const parsed = nameSchema.safeParse(data.get('name'));
		if (!parsed.success) return fail(400, { saveError: 'nombre inválido' });
		const dir = resolve(toolDir('compress'));
		const target = resolve(join(dir, basename(parsed.data)));
		if (!containedIn(dir, target)) return fail(400, { saveError: 'nombre inválido' });
		return saveAction(existsSync(target) ? target : null);
	},

	saveVideo: async ({ request }) => {
		const data = await request.formData();
		const jobId = z.string().uuid().safeParse(data.get('jobId'));
		if (!jobId.success) return fail(400, { saveError: 'video inválido' });
		const file = resolveVideoFile(jobId.data);
		return saveAction(file, {
			cleanupDir: file && basename(dirname(file)) === jobId.data ? dirname(file) : undefined,
			onSaved: (dest) => updateJob(jobId.data, { output_path: dest })
		});
	}
};
