import { asLang } from '$lib/i18n/translate';
import { detectBinaries } from '$lib/server/binaries';

export function load({ cookies }) {
	return { binaries: detectBinaries(), lang: asLang(cookies.get('lang')) };
}
