import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { browserDownload } from '$lib/server/save-dialog';
import { serveMedia } from '$lib/server/serve-media';

export const GET: RequestHandler = ({ params, request }) => {
	const file = browserDownload(params.token);
	if (!file) error(404, 'el archivo ya no está');
	return serveMedia(file.path, request.headers.get('range'), 'attachment', file.name);
};
