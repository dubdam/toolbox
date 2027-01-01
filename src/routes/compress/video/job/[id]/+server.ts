import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { cancelVideo } from '$lib/server/compress-video';
import { jobEventsResponse } from '$lib/server/job-events';
import { getJob } from '$lib/server/jobs';

function compressJob(raw: string): string {
	const id = z.string().uuid().safeParse(raw);
	if (!id.success) error(400, 'id inválido');
	if (getJob(id.data)?.tool !== 'compress') error(404, 'no está');
	return id.data;
}

export const GET: RequestHandler = ({ params }) => jobEventsResponse(compressJob(params.id));

export const DELETE: RequestHandler = async ({ params }) => {
	await cancelVideo(compressJob(params.id));
	return new Response(null, { status: 204 });
};
