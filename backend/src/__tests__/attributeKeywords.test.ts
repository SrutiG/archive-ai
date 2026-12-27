import { findColors, findFabrics, findFits, findPatterns, findSilhouettes } from '../domain/attributeKeywords';

describe('details named in a text', () => {
  it.each([
    ['An olive green jacket', ['olive']],
    ['Cream blouse with camel trim', ['cream', 'camel']],
    ['Sky-blue shirt', ['sky-blue']],
    ['Navy blue and white tee', ['navy', 'white']],
    ['black-maxi-dress', ['black']],
    ['Grey wool coat', ['gray']],
    ['Tailored tank with covered buttons', []],
  ])('finds the colors in "%s"', (text, colors) => {
    expect(findColors(text)).toEqual(colors);
  });

  it('matches whole words however they are joined', () => {
    expect(findSilhouettes('V neck top, long-sleeved')).toEqual(['v-neck', 'long-sleeve']);
    expect(findSilhouettes('Short jacket')).toEqual([]);
    expect(findPatterns('Polka_dot skirt')).toEqual(['polka-dot']);
    expect(findPatterns('Pay at checkout')).toEqual([]);
    expect(findFits('Fitted through the waist')).toEqual(['slim']);
    expect(findFabrics('Viscose and wool, other fibers')).toEqual(['rayon', 'wool']);
  });
});
