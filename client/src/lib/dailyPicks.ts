import type { Song } from '../types';

export function getDailyPicks(
  songs: Song[],
  count = 10,
  dateKey = new Date().toISOString().slice(0, 10)
): Song[] {
  if (songs.length <= count) return songs;

  let seed = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    seed = (seed * 31 + dateKey.charCodeAt(i)) >>> 0;
  }

  const copy = [...songs];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy.slice(0, count);
}