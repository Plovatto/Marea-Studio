const RELOAD_FLAG = 'marea.messages-reload';

export function reloadOnce() {
  try {
    if (sessionStorage.getItem(RELOAD_FLAG) !== null) return;
    sessionStorage.setItem(RELOAD_FLAG, '1');
  } catch {
    return;
  }
  location.reload();
}

export function clearReloadFlag() {
  try {
    sessionStorage.removeItem(RELOAD_FLAG);
  } catch {
    return;
  }
}
