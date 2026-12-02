// Tumble Daily — shared daily configuration, physics and scoring.
// Pure functions only: the same code runs on client (gameplay) and
// server (score validation), so a score can always be re-derived.

export type PieceKind =
  | 'crate'
  | 'barrel'
  | 'book'
  | 'teapot'
  | 'boot'
  | 'fish'
  | 'lamp'
  | 'banana'
  | 'anvil'
  | 'plant'
  | 'guitar'
  | 'bucket';

export type PieceSpec = {
  kind: PieceKind;
  label: string;
  // Size in game units. The play field is FIELD_WIDTH units wide.
  width: number;
  height: number;
  // Horizontal centre-of-mass offset from the geometric centre, in units.
  // Odd objects balance oddly — that is the game.
  comOffset: number;
  color: string;
};

export const FIELD_WIDTH = 100;
export const PIECES_PER_DAY = 5;

const POOL: PieceSpec[] = [
  { kind: 'crate', label: 'Crate', width: 30, height: 16, comOffset: 0, color: '#c98a4b' },
  { kind: 'barrel', label: 'Barrel', width: 22, height: 20, comOffset: 0, color: '#9a5b33' },
  { kind: 'book', label: 'Big book', width: 34, height: 9, comOffset: -2, color: '#4f7f8f' },
  { kind: 'teapot', label: 'Teapot', width: 24, height: 14, comOffset: 3, color: '#b5533c' },
  { kind: 'boot', label: 'Boot', width: 26, height: 15, comOffset: -4, color: '#6b4f2e' },
  { kind: 'fish', label: 'Fish', width: 32, height: 10, comOffset: 2, color: '#5f8f6e' },
  { kind: 'lamp', label: 'Lamp', width: 18, height: 22, comOffset: 0, color: '#d9a441' },
  { kind: 'banana', label: 'Banana bunch', width: 24, height: 12, comOffset: 4, color: '#e3c84f' },
  { kind: 'anvil', label: 'Anvil', width: 28, height: 13, comOffset: 0, color: '#5a5f6b' },
  { kind: 'plant', label: 'Plant pot', width: 20, height: 16, comOffset: -1, color: '#7a9e43' },
  { kind: 'guitar', label: 'Guitar', width: 36, height: 11, comOffset: 5, color: '#a86a3a' },
  { kind: 'bucket', label: 'Bucket', width: 21, height: 15, comOffset: 0, color: '#7d8aa0' },
];

export type DailyConfig = {
  date: string; // YYYY-MM-DD (UTC)
  pieces: PieceSpec[]; // in drop order
  platformWidth: number; // units, centred on the field
  wind: number; // -3..3 units of drift applied while a piece falls
};

// Deterministic string hash (FNV-1a) + mulberry32 PRNG.
const hashSeed = (text: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

const mulberry32 = (seed: number) => {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const utcDateString = (d: Date): string => d.toISOString().slice(0, 10);

export const getDailyConfig = (date: string): DailyConfig => {
  const rng = mulberry32(hashSeed(`tumble-daily:${date}`));
  const shuffled = [...POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffled[i]!;
    shuffled[i] = shuffled[j]!;
    shuffled[j] = tmp;
  }
  return {
    date,
    pieces: shuffled.slice(0, PIECES_PER_DAY),
    platformWidth: 44 + Math.floor(rng() * 4) * 4, // 44..56
    wind: Math.floor(rng() * 7) - 3, // -3..3
  };
};

// --- Physics ---------------------------------------------------------------

export type PlacedPiece = {
  spec: PieceSpec;
  // Left edge x (units) after settling, and its base y (height of support).
  x: number;
  baseY: number;
  tiltDeg: number; // visual tilt after settling
  standing: boolean;
};

export type DropResult = {
  placed: PlacedPiece;
  towerHeight: number;
};

// The support under a span [x, x+width]: the highest top surface that
// overlaps the span by at least 25% of the piece width. Returns the
// support's top height and its horizontal centre of the overlap.
const supportUnder = (
  tower: PlacedPiece[],
  platformWidth: number,
  x: number,
  width: number
): { topY: number; centre: number } => {
  const platLeft = (FIELD_WIDTH - platformWidth) / 2;
  let best = { topY: 0, centre: FIELD_WIDTH / 2, overlap: 0 };
  const consider = (left: number, w: number, topY: number) => {
    const overlap = Math.min(x + width, left + w) - Math.max(x, left);
    if (overlap < width * 0.25) return;
    if (topY > best.topY || (topY === best.topY && overlap > best.overlap)) {
      best = {
        topY,
        centre: (Math.max(x, left) + Math.min(x + width, left + w)) / 2,
        overlap,
      };
    }
  };
  consider(platLeft, platformWidth, 0);
  for (const p of tower) {
    if (!p.standing) continue;
    consider(p.x, p.spec.width, p.baseY + p.spec.height);
  }
  return best;
};

// Settle one dropped piece. `dropX` is the left edge the player chose;
// wind shifts it during the fall. A piece stands when its centre of mass
// lands within the support span with margin; the margin shrinks as the
// tower grows, so tall towers demand precision.
export const settleDrop = (
  tower: PlacedPiece[],
  config: DailyConfig,
  spec: PieceSpec,
  dropX: number
): DropResult => {
  const x = Math.max(
    0,
    Math.min(FIELD_WIDTH - spec.width, dropX + config.wind)
  );
  const support = supportUnder(tower, config.platformWidth, x, spec.width);
  const com = x + spec.width / 2 + spec.comOffset;
  const standingCount = tower.filter((p) => p.standing).length;
  const margin = Math.max(1.5, 6 - standingCount * 1.5);
  const offset = com - support.centre;
  const stands = Math.abs(offset) <= spec.width / 2 - margin + 4;

  const placed: PlacedPiece = {
    spec,
    x,
    baseY: support.topY,
    tiltDeg: stands ? Math.max(-9, Math.min(9, offset * 0.55)) : offset > 0 ? 34 : -34,
    standing: stands,
  };
  const next = [...tower, placed];
  return { placed, towerHeight: towerHeightOf(next) };
};

export const towerHeightOf = (tower: PlacedPiece[]): number =>
  tower
    .filter((p) => p.standing)
    .reduce((max, p) => Math.max(max, p.baseY + p.spec.height), 0);

// Score: tower height in "cm" (1 unit = 1 cm) plus a stability bonus of
// up to 2 per standing piece (straighter pieces earn more).
export const scoreOf = (tower: PlacedPiece[]): number => {
  const height = towerHeightOf(tower);
  const bonus = tower
    .filter((p) => p.standing)
    .reduce((sum, p) => sum + Math.max(0, 2 - Math.abs(p.tiltDeg) / 6), 0);
  return Math.round(height + bonus);
};

// Upper bound the server uses to reject impossible scores: every piece
// standing perfectly straight.
export const maxPossibleScore = (config: DailyConfig): number =>
  config.pieces.reduce((sum, p) => sum + p.height, 0) + PIECES_PER_DAY * 2;
