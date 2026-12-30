export const MESSAGES_RELOAD_FLAG = 'marea.messages-reload';
export const SITE_MESSAGES_RELOAD_FLAG = 'marea.site-messages-reload';

export function reloadOnce(flag = MESSAGES_RELOAD_FLAG) {
  try {
    if (sessionStorage.getItem(flag) !== null) return false;
    sessionStorage.setItem(flag, '1');
  } catch {
    return false;
  }
  location.reload();
  return true;
}

export function clearReloadFlag(flag = MESSAGES_RELOAD_FLAG) {
  try {
    sessionStorage.removeItem(flag);
  } catch {
    return;
  }
}
