export async function api<T>(path: string, data?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/' + path, data === undefined
    ? { cache: 'no-store', signal }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Terjadi kesalahan. Coba lagi.');
  return result as T;
}
export const graphemes = (s: string) => Array.from(new Intl.Segmenter('id', { granularity: 'grapheme' }).segment(s)).length;
