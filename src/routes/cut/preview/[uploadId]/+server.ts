import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { inboxFile } from '$lib/server/cut';
import { serveMedia } from '$lib/server/serve-media';

export const GET: RequestHandler = ({ params, request }) => {
	const uploadId = z.string().uuid().safeParse(params.uploadId);
	if (!uploadId.success) error(400, 'upload inválido');
	const target = inboxFile(uploadId.data);
	if (!target) error(404, 'no está');
	return serveMedia(target, request.headers.get('range'), 'inline');
};
