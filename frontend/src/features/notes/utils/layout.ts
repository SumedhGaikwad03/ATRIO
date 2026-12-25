/**
 * Pure deterministic rotation calculation for note cards.
 * Computes a small tilt angle (-3deg to +3deg) based on the note ID hash.
 */
export function getNoteRotation(id: string): number {
  const seed = id.slice(-3);
  const parsed = Number.parseInt(seed, 16);
  if (Number.isNaN(parsed)) {
    return 0;
  }

  return ((parsed % 5) - 2) * 1.5;
}

export default getNoteRotation;
