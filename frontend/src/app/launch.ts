const TOKEN_KEY = 'formpromo.launch';

function forget(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    return;
  }
}

export function takeToken(): string | null {
  forget();
  const m = /[#&]k=([^&]+)/.exec(location.hash);
  if (!m) return null;
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  return decodeURIComponent(m[1]);
}
