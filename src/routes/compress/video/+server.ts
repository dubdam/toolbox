import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { receiveVideo, VideoError } from '$lib/server/compress-video';

export const POST: RequestHandler = async ({ request, url }) => {
	// Not a form content type, so another site can't send this without a CORS preflight.
	if (request.headers.get('content-type') !== 'application/octet-stream') error(415, 'tipo inválido');
	const name = url.searchParams.get('name');
	if (!name || !request.body) error(400, 'soltá un video');
	try {
		return json(await receiveVideo(request.body, name));
	} catch (err) {
		error(400, err instanceof VideoError ? err.message : 'no pude leer el video');
	}
};
