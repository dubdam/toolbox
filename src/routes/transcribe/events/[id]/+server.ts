import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { jobEventsResponse } from '$lib/server/job-events';
import { getJob } from '$lib/server/jobs';

export const GET: RequestHandler = ({ params }) => {
	const id = z.string().uuid().safeParse(params.id);
	if (!id.success) error(400, 'id inválido');
	const job = getJob(id.data);
	if (!job || job.tool !== 'transcribe') error(404, 'no está');
	return jobEventsResponse(id.data);
};
