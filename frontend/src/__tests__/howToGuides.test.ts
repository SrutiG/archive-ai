import { expect, it } from 'vitest';
import { HOW_TO_GUIDES } from '../constants/howToGuides';

const FOLDER = '../../public/static/how-to';
const files = Object.keys(import.meta.glob('../../public/static/how-to/*.svg'));
const drawings = Object.entries(HOW_TO_GUIDES).flatMap(([name, guide]) => (guide?.steps ?? []).map((_, index) => `${FOLDER}/${name}-${index + 1}.svg`));

it('has a drawing for every step of every guide, and no others', () => {
  expect([...files].sort()).toEqual([...drawings].sort());
});
