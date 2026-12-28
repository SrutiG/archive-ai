import React from 'react';
import type { WardrobeColorOption } from '../App';
import { COLOR_SWATCHES } from '../constants/colorSwatches';
import { SUNGLASSES_DRAWINGS } from './sunglassesDrawings';

const PANTS_POCKETS = <path d="M22 12 C22 17 20 19 18 19 M42 12 C42 17 44 19 46 19" fill="none" />;
const SHORTS = <path d="M17 14 H47 L53 46 H34 L32 28 L30 46 H11 Z" />;
const SHOE_SOLE = 'M8 46 H56 V51 H8 Z';

/** By the name that the server gives each style. `currentColor` is the color of the piece. */
const DRAWINGS: Record<string, React.ReactNode> = {
  beanie: (
    <>
      <path d="M13 42 C11 22 20 10 32 10 C44 10 53 22 51 42 Z" />
      <path d="M22 41 C20 28 23 17 29 11 M32 41 V10 M42 41 C44 28 41 17 35 11" fill="none" />
      <rect x="10" y="39" width="44" height="14" rx="4" />
      <path d="M17 40 V52 M24 40 V52 M31 40 V52 M38 40 V52 M45 40 V52" fill="none" />
    </>
  ),
  scarf: (
    <>
      <path d="M35 22 L47 24 L50 52 L38 53 Z" />
      <path d="M40 53 V58 M44 53 V58 M48 52 V57" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M20 22 L34 22 L31 56 L18 55 Z" />
      <path d="M20 55 V60 M24 55 V60 M29 56 V61" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 14 C12 4 52 4 52 14 C54 30 10 30 12 14 Z" />
      <path d="M17 13 C22 19 42 19 47 13 M16 20 C24 26 40 26 48 20" fill="none" />
    </>
  ),
  gloves: (
    <>
      <path d="M20 58 V42 L10 32 C7 28 12 24 16 27 L21 32 V14 C21 9 28 9 28 14 V9 C28 4 35 4 35 9 V11 C35 6 42 6 42 11 V17 C42 13 48 13 48 17 V40 C48 44 46 46 46 49 V58 Z" />
      <path d="M28 14 V29 M35 11 V29 M42 17 V29 M20 50 H46" fill="none" />
    </>
  ),
  earmuffs: (
    <>
      <path d="M14 36 C10 2 54 2 50 36" fill="none" stroke="currentColor" strokeWidth="5" />
      <circle cx="14" cy="40" r="11" />
      <circle cx="50" cy="40" r="11" />
      <path d="M9 37 L11 40 M14 34 V37 M18 40 L15 43 M46 37 L48 40 M52 34 V37 M55 41 L52 44" fill="none" />
    </>
  ),
  headband: (
    <>
      <path d="M8 30 C8 16 56 16 56 30 V42 C56 28 8 28 8 42 Z" opacity="0.65" />
      <path d="M8 28 C8 44 56 44 56 28 V42 C56 58 8 58 8 42 Z" />
      <path d="M27 41 C31 45 31 50 27 54 H37 C33 50 33 45 37 41 Z" />
    </>
  ),
  hoops: (
    <>
      <path d="M19 24 V17 M45 24 V17" fill="none" />
      <g fill="none" stroke="currentColor" strokeWidth="4">
        <circle cx="19" cy="36" r="12" />
        <circle cx="45" cy="36" r="12" />
      </g>
    </>
  ),
  studs: (
    <>
      <circle cx="20" cy="33" r="8" />
      <circle cx="44" cy="33" r="8" />
    </>
  ),
  necklace: (
    <>
      <path d="M12 8 C12 34 24 42 32 42 C40 42 52 34 52 8" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="32" cy="48" r="7" />
    </>
  ),
  ring: (
    <>
      <circle cx="32" cy="38" r="17" fill="none" stroke="currentColor" strokeWidth="5" />
      <path d="M24 14 L28 8 H36 L40 14 L32 23 Z" />
    </>
  ),
  tee: (
    <>
      <path d="M22 10 L6 20 L12 32 L19 28 V56 H45 V28 L52 32 L58 20 L42 10 C39 17 25 17 22 10 Z" />
      <path d="M19 28 V22 M45 28 V22" fill="none" />
    </>
  ),
  sweater: (
    <>
      <path d="M23 9 L12 16 L6 50 L14 52 L19 32 V56 H45 V32 L50 52 L58 50 L52 16 L41 9 C38 15 26 15 23 9 Z" />
      <path d="M19 51 H45 M7 45 L15 47 M57 45 L49 47 M21 12 C25 20 39 20 43 12" fill="none" />
    </>
  ),
  shirt: (
    <>
      <path d="M24 9 L12 15 L6 48 L14 50 L19 32 V57 H45 V32 L50 50 L58 48 L52 15 L40 9 Z" />
      <path d="M24 9 L32 17 L40 9 M24 9 L23 19 L32 17 L41 19 L40 9 M32 17 V57" fill="none" />
    </>
  ),
  pants: (
    <>
      <path d="M18 7 H46 L48 58 H36 L32 26 L28 58 H16 Z" />
      <path d="M18 12 H46" fill="none" />
      {PANTS_POCKETS}
    </>
  ),
  'wide-pants': (
    <>
      <path d="M20 7 H44 L56 58 H35 L32 26 L29 58 H8 Z" />
      <path d="M19 12 H45 M25 14 L20 57 M39 14 L44 57" fill="none" />
    </>
  ),
  skirt: (
    <>
      <path d="M22 8 H42 L52 56 C42 60 22 60 12 56 Z" />
      <path d="M21 13 H43 M28 14 L24 57 M36 14 L40 57" fill="none" />
    </>
  ),
  shorts: (
    <>
      {SHORTS}
      <path d="M16 19 H48 M32 19 V28" fill="none" />
    </>
  ),
  'tailored-shorts': (
    <>
      {SHORTS}
      <path d="M16 19 H48 M24 20 L21 46 M40 20 L43 46" fill="none" />
    </>
  ),
  sneaker: (
    <>
      <path d="M9 24 C15 28 21 27 24 21 L40 35 C48 37 55 38 56 46 H8 Z" />
      <path d="M27 31 L32 26 M32 35 L37 30" fill="none" />
      <path d={SHOE_SOLE} />
    </>
  ),
  boot: (
    <>
      <path d="M16 8 H36 V32 C46 34 55 37 56 47 H16 Z" />
      <path d="M36 20 L30 26 V8" fill="none" />
      <path d="M16 47 H56 V51 H28 V56 H16 Z" />
    </>
  ),
  sandal: (
    <>
      <path d="M8 48 C8 38 10 32 9 24 H27 V30 H15 C15 37 16 42 17 48 Z" />
      <path d="M32 48 C33 35 49 35 53 48 Z" />
      <path d="M6 47 H58 V52 H6 Z" />
    </>
  ),
  'heeled-sandal': (
    <>
      <path d="M8 28 V10 H27 V16 H14 V30 Z" />
      <path d="M38 48 C39 35 52 36 55 48 Z" />
      <path d="M8 25 C22 27 30 44 42 47 H59 V52 H40 C28 50 22 37 13 33 L12 56 H8 Z" />
    </>
  ),
  slide: (
    <>
      <path d="M7 42 H57 V50 H7 Z" />
      <path d="M26 42 C28 24 48 24 54 42 Z" />
    </>
  ),
  coat: (
    <>
      <path d="M24 6 L12 12 L6 44 L14 46 L18 30 L15 60 H49 L46 30 L50 46 L58 44 L52 12 L40 6 Z" />
      <path d="M24 6 L22 18 L32 30 L42 18 L40 6 M32 30 V60 M37 38 H38 M37 46 H38" fill="none" />
    </>
  ),
  jacket: (
    <>
      <path d="M24 10 L12 16 L6 48 L14 50 L18 34 V52 H46 V34 L50 50 L58 48 L52 16 L40 10 Z" />
      <path d="M24 10 L21 20 L32 28 L43 20 L40 10 M34 27 L36 52 M18 47 H46 M23 38 L28 36" fill="none" />
    </>
  ),
  tote: (
    <>
      <path d="M21 26 C21 4 43 4 43 26" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M10 22 H54 L50 57 H14 Z" />
    </>
  ),
  crossbody: (
    <>
      <path d="M14 34 C10 2 54 2 50 34" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <rect x="11" y="30" width="42" height="26" rx="5" />
      <path d="M11 34 C16 46 48 46 53 34" fill="none" />
      <circle cx="32" cy="43" r="2" fill="none" />
    </>
  ),
  backpack: (
    <>
      <path d="M26 12 C26 4 38 4 38 12" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M14 56 V24 C14 6 50 6 50 24 V56 Z" />
      <rect x="20" y="36" width="24" height="15" rx="3" />
      <path d="M14 28 H50" fill="none" />
    </>
  ),
  'wide-brim-hat': (
    <>
      <ellipse cx="32" cy="42" rx="29" ry="9" />
      <path d="M18 40 C18 14 46 14 46 40 C40 45 24 45 18 40 Z" />
      <path d="M18 35 C24 40 40 40 46 35" fill="none" />
    </>
  ),
  cap: (
    <>
      <path d="M10 40 C8 14 44 12 46 38 Z" />
      <path d="M28 40 C40 34 56 36 61 44 C50 42 38 44 28 40 Z" />
      <path d="M27 18 C24 26 24 34 25 40" fill="none" />
    </>
  ),
  'bucket-hat': (
    <>
      <path d="M20 34 L23 14 H41 L44 34 Z" />
      <path d="M20 32 H44 L58 50 C44 56 20 56 6 50 Z" />
    </>
  ),
  belt: (
    <>
      <path d="M4 27 H60 V37 H4 Z" />
      <path d="M46 32 H47 M52 32 H53" fill="none" />
      <rect x="18" y="23" width="14" height="18" rx="2" fill="none" strokeWidth="3" />
    </>
  ),
  'wide-belt': (
    <>
      <path d="M4 21 H60 V43 H4 Z" />
      <path d="M48 28 H49 M48 36 H49" fill="none" />
      <rect x="16" y="16" width="20" height="32" rx="2" fill="none" strokeWidth="3" />
    </>
  ),
  'braided-belt': (
    <>
      <path d="M4 26 H60 V38 H4 Z" />
      <path d="M36 26 L42 38 M42 26 L36 38 M44 26 L50 38 M50 26 L44 38 M52 26 L58 38 M58 26 L52 38 M4 26 L10 38 M10 26 L4 38" fill="none" />
      <rect x="16" y="22" width="14" height="20" rx="2" fill="none" strokeWidth="3" />
    </>
  ),
  'slip-dress': (
    <>
      <path d="M23 6 V14 M41 6 V14" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M22 14 C26 20 38 20 42 14 L43 28 L50 59 H14 L21 28 Z" />
    </>
  ),
  'shirt-dress': (
    <>
      <path d="M25 6 L13 11 L9 27 L17 29 L20 23 V32 L13 59 H51 L44 32 V23 L47 29 L55 27 L51 11 L39 6 Z" />
      <path d="M25 6 L32 13 L39 6 M32 13 V59 M20 32 H44" fill="none" />
    </>
  ),
  'knit-dress': (
    <>
      <path d="M26 5 H38 L51 11 L56 42 L49 43 L44 25 L46 59 H18 L20 25 L15 43 L8 42 L13 11 Z" />
      <path d="M26 5 V10 H38 V5 M26 26 L25 58 M32 26 V58 M38 26 L39 58" fill="none" />
    </>
  ),
  ...SUNGLASSES_DRAWINGS,
  pencil: <path d="M18 46 L20 37 L41 16 L48 23 L27 44 Z M37 20 L44 27" fill="none" stroke="#000" strokeWidth="2" />,
};

/** The outline is a gray mix of the color, so that it shows on black and on white pieces alike. */
const outlineOf = (swatch: string) => `color-mix(in srgb, ${swatch} 30%, #777)`;

const PieceDrawing: React.FC<{ drawing: string; color?: WardrobeColorOption }> = ({ drawing, color = 'gray' }) => {
  const swatch = COLOR_SWATCHES[color] ?? '#8d8f94';
  return (
    <svg
      viewBox="0 0 64 64"
      width="52"
      height="52"
      aria-hidden="true"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ color: swatch, fill: swatch, stroke: outlineOf(swatch) }}
    >
      {DRAWINGS[drawing]}
    </svg>
  );
};

export default PieceDrawing;
