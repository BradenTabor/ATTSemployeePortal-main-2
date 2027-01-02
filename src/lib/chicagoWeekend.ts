/** Daily forms are not required on weekends (Central time). Shared so every screen agrees. */
export function isChicagoWeekend(now: Date = new Date()): boolean {
  const day = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short' }).format(now);
  return day === 'Sat' || day === 'Sun';
}
