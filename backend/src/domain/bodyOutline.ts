import type { BodyInPicture } from './bodyInPicture';

/** The same shape as the pictures, so that the figure keeps its place. */
const WIDTH = 1024;
const HEIGHT = 1536;
const TOP_OF_HEAD = 90;
const FLOOR = 1440;

const FIGURE_COLOR = '#a9a9ab';
const BACKGROUND_COLOR = '#ece9e6';

/** Heads hardly differ in size between adults, so a shorter person is fewer heads tall. */
const HEAD_HEIGHT = 8.7;
const HEAD_WIDTH = 6.1;
const NECK_WIDTH = 3.8;
const ARM_WIDTH = 2.7;

/** The body is an oval: seen from the front it is wider than a circle of the same length around. */
const FRONT_WIDTH_OF_OVAL = 1.18;

/** Tape measures for an inseam start a little below the crotch. As a share of the height, few adults are outside the limits. */
const INCHES_ABOVE_INSEAM = 1.5;
const USUAL_CROTCH = 0.47;
const LOWEST_CROTCH = 0.41;
const HIGHEST_CROTCH = 0.52;

/** Inches from the middle of the body, and inches above the floor. */
type Point = [number, number];

/**
 * A front view of the person as a plain gray figure to scale, in SVG. The AI draws everyone with the long, thin legs
 * of a fashion sketch, whatever the words say, but follows a figure that it is shown. Undefined when a measurement
 * that it needs is missing.
 */
export function bodyOutline(body: BodyInPicture): string | undefined {
  const { heightInInches: height, chestInInches, waistInInches, hipsInInches, inseamInInches } = body;
  if (!height || !chestInInches || !waistInInches || !hipsInInches) {
    return undefined;
  }
  const chest = halfWidth(chestInInches);
  const waist = halfWidth(waistInInches);
  const hips = halfWidth(hipsInInches);
  const crotch = crotchHeight(height, inseamInInches);

  // From the neck down to the foot, then up the inside of the leg
  const outside: Point[] = [
    [NECK_WIDTH / 2, height * 0.86],
    [NECK_WIDTH / 2 + 0.2, height * 0.835],
    [chest * 1.1, height * 0.805],
    [chest * 1.12, height * 0.78],
    [chest * 0.97, height * 0.72],
    [waist, height * 0.62],
    [hips * 0.95, height * 0.54],
    [hips, height * 0.5],
    [hips * 0.97, crotch - 1],
    [hips * 0.62, height * 0.285],
    [hips * 0.64, height * 0.21],
    [hips * 0.37, height * 0.05],
    [hips * 0.42, 0],
  ];
  const inside: Point[] = [
    [hips * 0.14, 0],
    [hips * 0.16, height * 0.05],
    [hips * 0.1, height * 0.21],
    [hips * 0.14, height * 0.285],
    [hips * 0.05, crotch - 2],
    [0, crotch],
  ];
  const arm: Point[] = [
    [chest * 1.02, height * 0.79],
    [chest * 1.02 + 1.7, height * 0.63],
    [chest * 1.02 + 2.9, height * 0.44],
  ];

  const scale = (FLOOR - TOP_OF_HEAD) / height;
  const place = ([across, up]: Point): string => `${Math.round(across * scale)} ${Math.round(FLOOR - up * scale)}`;
  const curveThrough = (points: Point[]): string =>
    points
      .slice(1)
      .map(([across, up], index) => {
        const [previousAcross, previousUp] = points[index];
        const middle = (previousUp + up) / 2;
        return `C${place([previousAcross, middle])} ${place([across, middle])} ${place([across, up])}`;
      })
      .join(' ');

  const half =
    `<path d="M${place([0, height * 0.86])} L${place(outside[0])} ${curveThrough(outside)} L${place(inside[0])} ${curveThrough(inside)} Z"/>` +
    `<polyline points="${arm.map(place).join(' ')}" fill="none" stroke="${FIGURE_COLOR}" stroke-width="${ARM_WIDTH * scale}" ` +
    'stroke-linecap="round" stroke-linejoin="round"/>';
  const head =
    `<ellipse cx="0" cy="${TOP_OF_HEAD + (HEAD_HEIGHT / 2) * scale}" rx="${(HEAD_WIDTH / 2) * scale}" ry="${(HEAD_HEIGHT / 2) * scale}"/>` +
    `<path d="M${place([-NECK_WIDTH / 2, height * 0.89])} H${(NECK_WIDTH / 2) * scale} V${FLOOR - height * 0.84 * scale} H${(-NECK_WIDTH / 2) * scale} Z"/>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">` +
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${BACKGROUND_COLOR}"/>` +
    `<g fill="${FIGURE_COLOR}" transform="translate(${WIDTH / 2})">${head}${half}<g transform="scale(-1 1)">${half}</g></g></svg>`
  );
}

const halfWidth = (inchesAround: number): number => ((inchesAround / Math.PI) * FRONT_WIDTH_OF_OVAL) / 2;

function crotchHeight(height: number, inseam: number | undefined): number {
  const measured = inseam ? inseam + INCHES_ABOVE_INSEAM : height * USUAL_CROTCH;
  return Math.min(Math.max(measured, height * LOWEST_CROTCH), height * HIGHEST_CROTCH);
}
