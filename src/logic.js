export function togetherDays(from, through) {
  const utc = value => Date.parse(`${value}T00:00:00Z`);
  return Math.max(0, Math.round((utc(through) - utc(from)) / 86_400_000) + 1);
}

export function dateAt(timeZone, now = new Date()) {
  const values = Object.fromEntries(new Intl.DateTimeFormat('en', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone,
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function wrap(index, count) {
  return ((index % count) + count) % count;
}
