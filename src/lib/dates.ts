/** Días completos que faltan hasta `date` (0 si ya pasó). */
export function daysUntil(date: string | Date, now: Date = new Date()): number {
  const diff = new Date(date).getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

/** Días hasta `date` con signo (negativo si ya pasó). */
export function daysFromNow(date: string | Date, now: Date = new Date()): number {
  return Math.ceil((new Date(date).getTime() - now.getTime()) / 86_400_000);
}
