const TOKEN_KEY = 'formpromo.launch';

function keep(token: string): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    return;
  }
}

export function takeToken(): string | null {
  const m = /[#&]k=([^&]+)/.exec(location.hash);
  if (!m) return null;
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  const token = decodeURIComponent(m[1]);
  keep(token);
  return token;
}

export function keptToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
