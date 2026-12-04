const STORAGE_KEY = 'anian.state.v1';

const hasDesktopApi = () => Boolean(window.petAPI?.isElectron);

export async function loadState() {
  if (hasDesktopApi()) {
    try {
      return await window.petAPI.loadState();
    } catch (error) {
      console.warn('[store] desktop load failed', error);
      return null;
    }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveState(state) {
  if (hasDesktopApi()) {
    try {
      return await window.petAPI.saveState(state);
    } catch (error) {
      console.warn('[store] desktop save failed', error);
      return false;
    }
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export async function clearState() {
  if (hasDesktopApi()) {
    try {
      await window.petAPI.clearState?.();
    } catch (error) {
      console.warn('[store] desktop clear failed', error);
    }
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isDesktopApp() {
  return hasDesktopApi();
}
