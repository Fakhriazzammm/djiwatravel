/** Readable text for a failed server call. During a deploy the proxy answers with an HTML "updating" page; never show that raw. */
export function errorMessage(e: unknown, fallback: string): string {
  const m = e instanceof Error ? e.message.trim() : "";
  if (!m) return fallback;
  if (/^\s*<(!doctype|html)/i.test(m) || m.includes("<html") || m.length > 300)
    return "Server sedang diperbarui. Tunggu beberapa detik lalu coba lagi.";
  return m;
}
