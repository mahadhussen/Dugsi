// Where each of the 30 juz begins, as [surah, verse].
// Source: Tanzil's Quran metadata 1.0 (tanzil.net), QuranData.Juz, copied from
// the file by script. Copyright (C) 2008-2009 Tanzil.info, CC BY 3.0.

export const JUZ: readonly (readonly [surah: number, ayah: number])[] = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148],
  [5, 82], [6, 111], [7, 88], [8, 41], [9, 93], [11, 6],
  [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1],
  [25, 21], [27, 56], [29, 46], [33, 31], [36, 28], [39, 32],
  [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

/** The juz (1 to 30) a verse belongs to. */
export function juzOf(surah: number, ayah: number): number {
  let juz = 0;
  while (juz < JUZ.length && (JUZ[juz][0] < surah || (JUZ[juz][0] === surah && JUZ[juz][1] <= ayah))) juz++;
  return Math.max(1, juz);
}
