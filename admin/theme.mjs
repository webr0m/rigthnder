const storageKey = 'onlyfachos-admin-theme';
const media =
  typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: light)') : null;

export function currentAdminTheme() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {}
  return media?.matches ? 'light' : 'dark';
}

export function applyAdminTheme(theme = currentAdminTheme()) {
  const value = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = value;
  document.documentElement.style.colorScheme = value;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', value === 'light' ? '#f2efe6' : '#0d0d11');
  return value;
}

export function setAdminTheme(theme) {
  try {
    localStorage.setItem(storageKey, theme);
  } catch {}
  return applyAdminTheme(theme);
}

// Follow the operating system only until the operator chooses a theme explicitly.
export function watchSystemTheme(callback) {
  if (!media) return () => {};
  const listener = () => {
    try {
      if (localStorage.getItem(storageKey)) return;
    } catch {}
    callback(applyAdminTheme());
  };
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}
