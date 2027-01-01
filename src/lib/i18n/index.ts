import { page } from '$app/state';
import type { UiKey } from './en';
import { asLang, translateMessage, translateUi, type Lang, type Vars } from './translate';

export { asLang, LANGS, type Lang } from './translate';

/** Read from page data, not a module variable: the server renders every request in one process. */
export function currentLang(): Lang {
	return asLang(page.data.lang);
}

export function t(key: UiKey, vars?: Vars): string {
	return translateUi(currentLang(), key, vars);
}

export function tm(text: string): string {
	return translateMessage(currentLang(), text);
}
