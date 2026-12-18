const LOCAL_MINUTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const pad = (value: number) => String(value).padStart(2, '0');

export function localInput(instant: string) {
  const date = new Date(instant);
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function instantOf(local: string) {
  if (!LOCAL_MINUTE.test(local)) return undefined;
  const time = new Date(local).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : undefined;
}

export const editorTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
