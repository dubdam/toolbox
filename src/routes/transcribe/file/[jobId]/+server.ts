import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { readTranscript } from '$lib/server/transcribe';

export const GET: RequestHandler = ({ params }) => {
	const jobId = z.string().uuid().safeParse(params.jobId);
	if (!jobId.success) error(400, 'job inválido');
	const text = readTranscript(jobId.data);
	if (text == null) error(404, 'no está');
	return new Response(text, {
		headers: { 'content-type': 'text/plain; charset=utf-8' }
	});
};
