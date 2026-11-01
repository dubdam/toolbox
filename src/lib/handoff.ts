import type { ToolSlug } from '$lib/tools';

export interface Handoff {
	tool: ToolSlug;
	files?: File[];
	text?: string;
	html?: string;
	option?: string;
}

let pending: Handoff | null = null;

export function handOff(item: Handoff): void {
	pending = item;
}

export function takeHandoff(tool: ToolSlug): Handoff | null {
	if (pending?.tool !== tool) return null;
	const item = pending;
	pending = null;
	return item;
}

export function putFiles(input: HTMLInputElement, files: File[]): void {
	const dt = new DataTransfer();
	for (const file of files) dt.items.add(file);
	input.files = dt.files;
}
