import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { videoResult } from '$lib/server/compress-video';

export const GET: RequestHandler = async ({ params }) => {
	const id = z.string().uuid().safeParse(params.id);
	if (!id.success) error(400, 'id inválido');
	const result = await videoResult(id.data);
	if (!result) error(404, 'no está');
	return json(result);
};
