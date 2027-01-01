import { fail } from '@sveltejs/kit';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { copyFile, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { containedIn } from './safe-name';
import { ensureStorage, STORAGE_ROOT } from './storage';

// Only Windows has the native dialog; elsewhere the browser downloads the file like any other.
// TOOLBOX_SAVE=browser forces that on Windows too.
const NATIVE_DIALOG = process.platform === 'win32' && process.env.TOOLBOX_SAVE !== 'browser';

const LAST_DIR_FILE = join(STORAGE_ROOT, 'last-save-dir.txt');

// Only paths chosen in the dialog during this process can be revealed from the browser.
const savedPaths = new Set<string>();

const browserDownloads = new Map<string, { path: string; name: string }>();

// Fixed script; every user-influenced value arrives through env vars, never spliced into code.
const DIALOG_SCRIPT = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$owner.ShowInTaskbar = $false
$owner.Opacity = 0
$owner.StartPosition = 'CenterScreen'
$owner.Show()
$owner.Activate()
$d = New-Object System.Windows.Forms.SaveFileDialog
$d.Title = 'Guardar - toolbox'
$d.FileName = $env:TOOLBOX_SAVE_NAME
$d.InitialDirectory = $env:TOOLBOX_SAVE_DIR
$d.OverwritePrompt = $true
$d.AddExtension = $true
$ext = $env:TOOLBOX_SAVE_EXT
if ($ext) {
  $d.Filter = ($ext.ToUpper() + ' (*.' + $ext + ')|*.' + $ext + '|Todos los archivos (*.*)|*.*')
  $d.DefaultExt = $ext
}
$r = $d.ShowDialog($owner)
$owner.Close()
if ($r -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($d.FileName) }
`;

export class SaveError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'SaveError';
	}
}

function defaultDir(): string {
	const preferred = 'H:\\Downloads';
	if (existsSync(preferred)) return preferred;
	return join(homedir(), 'Downloads');
}

export function lastSaveDir(): string {
	try {
		const dir = readFileSync(LAST_DIR_FILE, 'utf8').trim();
		if (dir && existsSync(dir)) return dir;
	} catch {
		// first run or storage/ was wiped
	}
	return defaultDir();
}

function rememberDir(dir: string): void {
	ensureStorage();
	writeFileSync(LAST_DIR_FILE, dir, 'utf8');
}

export function windowsSafeName(raw: string): string {
	const cleaned = raw
		.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/[. ]+$/, '');
	return cleaned.slice(0, 200) || 'archivo';
}

// A download and its transcript can finish together; their dialogs open one after the other.
let dialogQueue: Promise<unknown> = Promise.resolve();

function askSavePath(suggestedName: string): Promise<string | null> {
	const next = dialogQueue.then(
		() => openDialog(suggestedName),
		() => openDialog(suggestedName)
	);
	dialogQueue = next.catch(() => {});
	return next;
}

async function openDialog(suggestedName: string): Promise<string | null> {
	const ext = extname(suggestedName).slice(1).replace(/[^a-zA-Z0-9]/g, '');
	const proc = Bun.spawn(
		['powershell.exe', '-NoProfile', '-NonInteractive', '-STA', '-Command', DIALOG_SCRIPT],
		{
			stdout: 'pipe',
			stderr: 'pipe',
			env: {
				...process.env,
				TOOLBOX_SAVE_NAME: suggestedName,
				TOOLBOX_SAVE_DIR: lastSaveDir(),
				TOOLBOX_SAVE_EXT: ext
			}
		}
	);
	const [out, err, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited
	]);
	if (code !== 0) throw new SaveError(err.trim().slice(-300) || 'no pude abrir el diálogo de guardar');
	const chosen = out.trim();
	return chosen ? resolve(chosen) : null;
}

// Cleanup is best effort: on Windows a file the preview player still has open can't be deleted yet.
async function removeQuietly(path: string, recursive = false): Promise<void> {
	await rm(path, { recursive, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => {});
}

async function moveFile(src: string, dest: string): Promise<void> {
	try {
		await rename(src, dest);
	} catch {
		await copyFile(src, dest);
		await removeQuietly(src);
	}
}

export interface SaveOptions {
	suggestedName?: string;
	/** Work folder inside storage/ to delete once the file is out. */
	cleanupDir?: string;
}

/**
 * Opens the Windows "Save as" dialog. A file that lives in storage/ is moved out (storage/ is only
 * the workshop); one already saved elsewhere is copied. Returns null if the user cancels.
 */
export async function saveAs(src: string, opts: SaveOptions = {}): Promise<string | null> {
	if (!existsSync(src)) throw new SaveError('el archivo ya no está');
	const dest = await askSavePath(windowsSafeName(opts.suggestedName ?? basename(src)));
	if (!dest) return null;
	const storage = resolve(STORAGE_ROOT);
	if (resolve(src) !== dest) {
		if (containedIn(storage, src)) await moveFile(src, dest);
		else await copyFile(src, dest);
	}
	if (opts.cleanupDir && containedIn(storage, opts.cleanupDir)) {
		await removeQuietly(opts.cleanupDir, true);
	}
	rememberDir(dirname(dest));
	savedPaths.add(dest);
	return dest;
}

export function browserDownload(token: string): { path: string; name: string } | null {
	const file = browserDownloads.get(token);
	return file && existsSync(file.path) ? file : null;
}

export function wasSavedHere(path: string): boolean {
	return savedPaths.has(resolve(path));
}

export async function saveAction(
	src: string | null,
	opts: SaveOptions & { onSaved?: (dest: string) => void } = {}
) {
	if (!src) return fail(400, { saveError: 'no encuentro el archivo' });
	if (!NATIVE_DIALOG) {
		if (!existsSync(src)) return fail(400, { saveError: 'el archivo ya no está' });
		const token = randomUUID();
		const name = windowsSafeName(opts.suggestedName ?? basename(src));
		browserDownloads.set(token, { path: resolve(src), name });
		return { downloadUrl: `/saved/file/${token}` };
	}
	try {
		const savedTo = await saveAs(src, opts);
		if (savedTo) opts.onSaved?.(savedTo);
		return { savedTo };
	} catch (err) {
		return fail(400, { saveError: err instanceof SaveError ? err.message : 'no pude guardar' });
	}
}
