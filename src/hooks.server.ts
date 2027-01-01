import type { Handle } from '@sveltejs/kit';
import { asLang } from '$lib/i18n/translate';
import { ensureStorage } from '$lib/server/storage';
import { getDb } from '$lib/server/db';

ensureStorage();
getDb();

export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', asLang(event.cookies.get('lang')))
	});
