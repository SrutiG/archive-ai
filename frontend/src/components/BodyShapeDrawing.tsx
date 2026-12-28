import React from 'react';

/** Half the width of the figure at each point, in the units of the drawing. */
export interface FigureWidths {
  shoulders: number;
  waist: number;
  hips: number;
}

const MIDDLE = 32;
/** The two sides share this much, or a thin line shows between them. */
const OVERLAP = 0.5;

/** One side of the figure, from the neck down to the foot and back up between the legs. */
function side({ shoulders, waist, hips }: FigureWidths, direction: 1 | -1): string {
  const at = (width: number, y: number) => `${MIDDLE + direction * width} ${y}`;
  return [
    `M${at(-OVERLAP, 15)} L${at(3, 15)} L${at(3, 21)}`,
    `C${at(4, 25)} ${at(shoulders, 23)} ${at(shoulders, 31)}`,
    `C${at(shoulders, 41)} ${at(waist, 42)} ${at(waist, 52)}`,
    `C${at(waist, 60)} ${at(hips, 61)} ${at(hips, 71)}`,
    `C${at(hips, 86)} ${at(hips * 0.55 + 1, 94)} ${at(hips * 0.5 + 1, 106)}`,
    `C${at(hips * 0.5 + 1, 122)} ${at(5, 130)} ${at(5, 146)}`,
    `L${at(1.5, 146)} L${at(0.6, 78)} L${at(-OVERLAP, 78)} Z`,
  ].join(' ');
}

const BodyShapeDrawing: React.FC<{ widths: FigureWidths }> = ({ widths }) => (
  <svg viewBox="8 0 48 148" fill="currentColor" aria-hidden="true">
    <ellipse cx={MIDDLE} cy="8.5" rx="5.5" ry="7.5" />
    <path d={side(widths, 1)} />
    <path d={side(widths, -1)} />
  </svg>
);

export default BodyShapeDrawing;
