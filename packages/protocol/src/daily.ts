/** The deal of the day (AGENTS.md §5) changes at midnight in France, for everyone at once. */
const DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The day of the deal of the day at `now` (milliseconds), as 2026-12-18. */
export function dayOf(now: number): string {
  const parts = DAY.formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
