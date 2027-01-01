// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		interface PageData {
			lang?: import('$lib/i18n/translate').Lang;
		}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
