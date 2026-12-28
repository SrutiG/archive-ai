import React from 'react';

/** Half the width of the form at each point, in the units of the drawing. */
export interface FormWidths {
  shoulders: number;
  bust: number;
  waist: number;
  hips: number;
}

const MIDDLE = 50;
const WAIST_Y = 60;

/** The outline from the top of the neck, down the right side, and up the left. */
function outline({ shoulders, bust, waist, hips }: FormWidths): string {
  const right = (width: number, y: number) => `${MIDDLE + width} ${y}`;
  const left = (width: number, y: number) => `${MIDDLE - width} ${y}`;
  const hem = hips - 3;
  return [
    `M${left(6, 8)} L${right(6, 8)}`,
    `C${right(6, 16)} ${right(9, 18)} ${right(shoulders - 3, 21)}`,
    `C${right(shoulders + 1, 23)} ${right(bust, 30)} ${right(bust, 38)}`,
    `C${right(bust, 47)} ${right(waist, 51)} ${right(waist, WAIST_Y)}`,
    `C${right(waist, 69)} ${right(hips, 73)} ${right(hips, 84)}`,
    `C${right(hips, 91)} ${right(hem + 1, 96)} ${right(hem, 100)}`,
    `Q${MIDDLE} 105 ${left(hem, 100)}`,
    `C${left(hem + 1, 96)} ${left(hips, 91)} ${left(hips, 84)}`,
    `C${left(hips, 73)} ${left(waist, 69)} ${left(waist, WAIST_Y)}`,
    `C${left(waist, 51)} ${left(bust, 47)} ${left(bust, 38)}`,
    `C${left(bust, 30)} ${left(shoulders + 1, 23)} ${left(shoulders - 3, 21)}`,
    `C${left(9, 18)} ${left(6, 16)} ${left(6, 8)} Z`,
  ].join(' ');
}

/** A dressmaker's form on a stand. A plain whole figure looks eerie at this size. */
const BodyShapeDrawing: React.FC<{ widths: FormWidths }> = ({ widths }) => (
  <svg viewBox="10 0 80 132" stroke="#4a4a4a" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M50 102 V122 M34 127 Q50 117 66 127" fill="none" stroke="#8c8c8c" strokeWidth="3" />
    <path d={outline(widths)} fill="#dcdcdc" />
    <ellipse cx={MIDDLE} cy="8" rx="6" ry="2.5" fill="#9a9a9a" />
    <path
      d={`M50 12 V102 M${MIDDLE - widths.waist} ${WAIST_Y} Q50 ${WAIST_Y + 4} ${MIDDLE + widths.waist} ${WAIST_Y}`}
      fill="none"
      strokeWidth="0.75"
      strokeDasharray="2 2.5"
    />
  </svg>
);

export default BodyShapeDrawing;
