// Upload helpers. Files under the cap embed as base64 data URIs — they then
// live inside the spec, persist across reloads, ride along in theme.json,
// and appear in kit exports (demo.html included). Over the cap we fall back
// to a session-only blob URL so the user can still design with the asset.

export const MEDIA_CAPS: Record<string, number> = {
  image: 8 * 1024 * 1024,
  video: 20 * 1024 * 1024,
  audio: 12 * 1024 * 1024,
};

export function fileToDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

/** Embed if within cap, else blob + honest warning. Returns the src to use. */
export async function importMedia(file: File, kind: string): Promise<string> {
  const cap = MEDIA_CAPS[kind] ?? 8 * 1024 * 1024;
  if (file.size <= cap) {
    const data = await fileToDataUrl(file);
    if (data) return data;
  }
  window.alert(
    `${file.name} is over ${Math.round((MEDIA_CAPS[kind] ?? 0) / 1024 / 1024)}MB, so it is loaded for this session only (blob). ` +
      `Use a smaller file or a URL to make it persist and export with the kit.`
  );
  return URL.createObjectURL(file);
}
