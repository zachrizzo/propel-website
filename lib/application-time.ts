export function formatApplicationTime(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000);
  if (milliseconds > 0 && seconds === 0) return "<1 s";
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours) return minutes % 60 ? `${hours} hr ${minutes % 60} min` : `${hours} hr`;
  return seconds % 60 ? `${minutes} min ${seconds % 60} s` : `${minutes} min`;
}
