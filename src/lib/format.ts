const LOCALE = 'en-GB';

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
}

export function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
