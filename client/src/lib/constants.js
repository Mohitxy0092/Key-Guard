export const ENROLLMENT_TEXT = 'the quick brown fox jumps over the lazy dog. typing patterns help keep sessions safe.';
export const formatDate = (value) => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
export const formatScore = (value) => value == null ? '—' : Number(value).toFixed(2);
