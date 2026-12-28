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

  it.each([
    ['Silk cami with spaghetti straps', ['spaghetti-strap']],
    ['Strapless one-shoulder', ['strapless', 'one-shoulder']],
    ['Pleated flare trousers, boot-cut fit', ['flared-leg', 'bootcut']],
    ['Overalls with balloon legs', ['barrel-leg']],
    ['Skinny belt with flared ends', []],
  ])('finds the straps and leg shapes in "%s"', (text, silhouettes) => {
    expect(findSilhouettes(text)).toEqual(silhouettes);
  });

  it('matches whole words however they are joined', () => {
    expect(findSilhouettes('V neck top, long-sleeved')).toEqual(['v-neck', 'long-sleeve']);
    expect(findSilhouettes('Knee-high stiletto boots')).toEqual(['knee-high', 'high-heel']);
    expect(findSilhouettes('Short jacket')).toEqual([]);
    expect(findPatterns('Polka_dot skirt')).toEqual(['polka-dot']);
    expect(findPatterns('Pay at checkout')).toEqual([]);
    expect(findFits('Fitted through the waist')).toEqual(['slim']);
    expect(findFabrics('Viscose and wool, other fibers')).toEqual(['rayon', 'wool']);
  });
});
