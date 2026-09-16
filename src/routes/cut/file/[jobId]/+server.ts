import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { resolveCutFile } from '$lib/server/cut';
import { serveMedia } from '$lib/server/serve-media';

export const GET: RequestHandler = ({ params, url, request }) => {
	const jobId = z.string().uuid().safeParse(params.jobId);
	if (!jobId.success) error(400, 'job inválido');
	const target = resolveCutFile(jobId.data);
	if (!target) error(404, 'no está');
	const inline = url.searchParams.get('inline') === '1';
	return serveMedia(target, request.headers.get('range'), inline ? 'inline' : 'attachment');
};
