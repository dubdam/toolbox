import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { revealInExplorer } from '$lib/server/reveal';
import { wasSavedHere } from '$lib/server/save-dialog';

const bodySchema = z.object({ path: z.string().min(1).max(1000) });

export const POST: RequestHandler = async ({ request }) => {
	const parsed = bodySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success || !wasSavedHere(parsed.data.path)) error(400, 'ruta inválida');
	revealInExplorer(parsed.data.path);
	return json({ ok: true });
};
