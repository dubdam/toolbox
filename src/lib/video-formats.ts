export const VIDEO_EXTENSIONS = ['mp4', 'mov', 'm4v', 'mkv', 'webm', 'avi', 'wmv', 'mpg', 'mpeg', '3gp'];

export const VIDEO_QUALITIES = ['high', 'balanced', 'light'] as const;
export type VideoQuality = (typeof VIDEO_QUALITIES)[number];

export const VIDEO_SIZES = ['original', '1080', '720', '480'] as const;
export type VideoSize = (typeof VIDEO_SIZES)[number];

export interface VideoUpload {
	uploadId: string;
	name: string;
	size: number;
	duration: number;
	width: number | null;
	height: number | null;
}

export interface VideoResult {
	outputName: string;
	outputBytes: number;
	width: number | null;
	height: number | null;
}

export function isVideoFile(f: { name: string; type: string }): boolean {
	if (f.type.startsWith('video/')) return true;
	const dot = f.name.lastIndexOf('.');
	return dot >= 0 && VIDEO_EXTENSIONS.includes(f.name.slice(dot + 1).toLowerCase());
}
