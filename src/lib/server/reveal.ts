import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

export function revealInExplorer(filePath: string): void {
	const abs = resolve(filePath);
	// Explorer only accepts quotes around the path, not around the whole argument; with the default
	// quoting a path with spaces falls back to Documents. A Windows path can't contain a quote.
	spawn('explorer', [`/select,"${abs}"`], {
		detached: true,
		stdio: 'ignore',
		windowsVerbatimArguments: true
	}).unref();
}
