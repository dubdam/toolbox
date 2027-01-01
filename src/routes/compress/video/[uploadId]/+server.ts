import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { discardVideo, startVideo, VideoError } from '$lib/server/compress-video';
import { VIDEO_QUALITIES, VIDEO_SIZES } from '$lib/video-formats';

const optionsSchema = z.object({
	quality: z.enum(VIDEO_QUALITIES),
	size: z.enum(VIDEO_SIZES)
});

function uploadId(raw: string): string {
	const id = z.string().uuid().safeParse(raw);
	if (!id.success) error(400, 'video inválido');
	return id.data;
}

export const POST: RequestHandler = async ({ params, request }) => {
	const id = uploadId(params.uploadId);
	if (!request.headers.get('content-type')?.startsWith('application/json')) error(415, 'tipo inválido');
	const options = optionsSchema.safeParse(await request.json().catch(() => null));
	if (!options.success) error(400, 'opciones inválidas');
	try {
		return json({ jobId: startVideo(id, options.data.quality, options.data.size).id });
	} catch (err) {
		error(400, err instanceof VideoError ? err.message : 'no pude empezar');
	}
};

export const DELETE: RequestHandler = async ({ params }) => {
	await discardVideo(uploadId(params.uploadId));
	return new Response(null, { status: 204 });
};
