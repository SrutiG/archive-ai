import type { WardrobeItem } from '../../domain';
import { findMissingParts, isRepeat, isWearable } from '../../domain/outfitChecks';

/** Problems that need no judgment, for each outfit in one answer. */
export function findProblems(outfits: WardrobeItem[][], disliked: WardrobeItem[][]): string[][] {
  return outfits.map((outfit, index) => {
    const problems: string[] = [];
    const missing = findMissingParts(outfit);
    if (missing.length > 0) {
      problems.push(`no ${missing.join(' or ')}`);
    } else if (!isWearable(outfit)) {
      problems.push('two of what is worn once, such as shoes, bags or hats');
    }
    if (outfits.slice(0, index).some(earlier => isRepeat(outfit, earlier))) {
      problems.push('repeats another outfit in this answer');
    }
    if (disliked.some(earlier => isRepeat(outfit, earlier))) {
      problems.push('repeats an outfit they disliked');
    }
    return problems;
  });
}
