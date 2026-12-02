import type { ReactNode } from 'react';
import type { PieceKind } from '../../shared/daily';

// One hand-drawn SVG silhouette per object, in a 100x60 box that is
// stretched to the piece's real proportions. Chunky shapes + a darker
// outline keep every object readable at small sizes.
const art: Record<PieceKind, ReactNode> = {
  crate: (
    <>
      <rect x="4" y="6" width="92" height="48" rx="4" />
      <path d="M4 6 L96 54 M96 6 L4 54" strokeWidth="5" fill="none" />
    </>
  ),
  barrel: (
    <>
      <path d="M22 4 Q50 -4 78 4 L84 30 Q84 56 78 56 L22 56 Q16 30 22 4 Z" />
      <path d="M19 18 H81 M19 42 H81" strokeWidth="5" fill="none" />
    </>
  ),
  book: (
    <>
      <rect x="4" y="10" width="92" height="40" rx="4" />
      <path d="M16 10 V50 M16 22 H88 M16 34 H88" strokeWidth="4" fill="none" />
    </>
  ),
  teapot: (
    <>
      <path d="M28 18 Q50 8 72 18 L76 40 Q50 56 24 40 Z" />
      <path d="M72 22 L94 12 L90 26 L74 30 M28 24 Q10 30 20 42" strokeWidth="6" fill="none" />
      <circle cx="50" cy="12" r="5" />
    </>
  ),
  boot: (
    <>
      <path d="M30 4 H52 V34 L84 44 Q92 46 92 54 L92 56 H28 V46 H40 V4 Z" />
      <path d="M30 14 H52 M30 24 H52" strokeWidth="4" fill="none" />
    </>
  ),
  fish: (
    <>
      <path d="M6 30 Q36 6 66 14 L92 4 L86 30 L92 56 L66 46 Q36 54 6 30 Z" />
      <circle cx="24" cy="26" r="4" fill="#fff8ec" stroke="none" />
      <path d="M40 16 Q48 30 40 44" strokeWidth="4" fill="none" />
    </>
  ),
  lamp: (
    <>
      <path d="M34 4 H66 L78 26 H22 Z" />
      <path d="M50 26 V48 M32 54 H68 M40 48 H60" strokeWidth="6" fill="none" />
    </>
  ),
  banana: (
    <>
      <path d="M14 8 Q22 44 58 52 Q84 56 92 40 Q70 52 44 40 Q22 28 22 6 Z" />
      <path d="M22 6 Q30 34 58 44" strokeWidth="4" fill="none" />
    </>
  ),
  anvil: (
    <>
      <path d="M6 14 H94 L78 26 H64 V38 H76 V54 H24 V38 H36 V26 H20 Z" />
    </>
  ),
  plant: (
    <>
      <path d="M28 28 H72 L66 56 H34 Z" />
      <path d="M50 28 Q50 8 34 6 Q46 16 50 24 Q54 12 68 8 Q56 20 52 26" strokeWidth="5" fill="none" />
    </>
  ),
  guitar: (
    <>
      <path d="M8 38 Q8 18 30 20 Q40 10 54 16 L92 8 L94 18 L62 30 Q74 44 62 52 Q30 62 12 52 Q6 46 8 38 Z" />
      <circle cx="34" cy="38" r="7" fill="#fff8ec" stroke="none" />
    </>
  ),
  bucket: (
    <>
      <path d="M20 14 H80 L72 56 H28 Z" />
      <path d="M20 14 Q50 -6 80 14 M26 30 H74" strokeWidth="5" fill="none" />
    </>
  ),
};

export const PieceArt = ({
  kind,
  color,
  className,
}: {
  kind: PieceKind;
  color: string;
  className?: string;
}) => (
  <svg
    viewBox="0 0 100 60"
    preserveAspectRatio="none"
    className={className}
    aria-hidden="true"
    fill={color}
    stroke="#3d2b1f"
    strokeWidth="3"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    {art[kind]}
  </svg>
);
