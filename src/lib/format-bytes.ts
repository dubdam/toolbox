export function splitBytes(n: number): { value: string; unit: string } {
	if (n < 1024) return { value: String(n), unit: 'B' };
	if (n < 1024 ** 2) return { value: (n / 1024).toFixed(1), unit: 'KB' };
	if (n < 1024 ** 3) return { value: (n / 1024 ** 2).toFixed(2), unit: 'MB' };
	return { value: (n / 1024 ** 3).toFixed(2), unit: 'GB' };
}
