import { fail } from '@sveltejs/kit';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { saveAction, windowsSafeName } from '$lib/server/save-dialog';
import { ensureStorage, toolDir } from '$lib/server/storage';

const contentSchema = z.string();

function markdownName(raw: string): string {
	const name = windowsSafeName(basename(raw.trim()) || 'nota');
	return /\.(md|markdown)$/i.test(name) ? name : `${name}.md`;
}

export const actions = {
	save: async ({ request }) => {
		const data = await request.formData();
		const contentParsed = contentSchema.safeParse(data.get('content'));
		if (!contentParsed.success) return fail(400, { saveError: 'contenido inválido' });
		const name = markdownName(String(data.get('name') ?? 'nota.md'));
		ensureStorage();
		const dir = join(toolDir('markdown'), randomUUID());
		mkdirSync(dir, { recursive: true });
		const draft = join(dir, name);
		writeFileSync(draft, contentParsed.data, 'utf8');
		return saveAction(draft, { cleanupDir: dir });
	}
};
