import { useState } from 'react';
import type { WardrobeItem } from '../App';
import { reportFailure } from '../utils/errorReports';
import { findItems, type FoundItem, type Source } from '../utils/findItems';
import { inTurns } from '../utils/inTurns';
import { addFoundItem } from '../utils/saveItem';
import { fillInFromListing, readVersion, type ShopVersion } from '../utils/shopVersions';

const nameOf = (source: Source) => {
  if (source.kind === 'photo') return source.photo.name;
  return source.kind === 'link' ? source.url : 'Your list';
};

const reasonOf = (error: unknown) => (error instanceof Error && error.message) || 'Please try again.';

/** The items found so far in what the user sent, which they can change before adding them. */
export function useFoundItems() {
  const [items, setItems] = useState<FoundItem[]>([]);
  const [readingCount, setReadingCount] = useState(0);
  const [problems, setProblems] = useState<string[]>([]);
  const [isAdding, setIsAdding] = useState(false);

  const read = async (source: Source) => {
    try {
      const found = await findItems(source);
      setItems(current => [...current, ...found]);
      if (found.length === 0) {
        setProblems(current => [...current, `${nameOf(source)}: we found no clothes here.`]);
      }
    } catch (error) {
      reportFailure('Could not find items', error);
      setProblems(current => [...current, `${nameOf(source)}: ${reasonOf(error)}`]);
    } finally {
      setReadingCount(count => count - 1);
    }
  };

  const find = (sources: Source[]) => {
    setProblems([]);
    setReadingCount(count => count + sources.length);
    return inTurns(sources, read);
  };

  const replace = (changed: FoundItem) =>
    setItems(current => current.map(item => (item.key === changed.key ? changed : item)));

  /** Throws when the listing cannot be read. */
  const fillIn = async (key: string, version: ShopVersion) => {
    const listed = await readVersion(version);
    setItems(current => current.map(item => (item.key === key ? fillInFromListing(item, listed) : item)));
  };

  const remove = (key: string) => setItems(current => current.filter(item => item.key !== key));

  /** Returns the items that were added. Any others stay in the list, so that the user can try again. */
  const addAll = async (): Promise<WardrobeItem[]> => {
    const added: WardrobeItem[] = [];
    setProblems([]);
    setIsAdding(true);
    await inTurns(items, async item => {
      try {
        added.push(await addFoundItem(item));
        remove(item.key);
      } catch (error) {
        reportFailure('Could not add a found item', error);
        setProblems(current => [...current, `${item.values.title} wasn't added: ${reasonOf(error)}`]);
      }
    });
    setIsAdding(false);
    return added;
  };

  return { items, readingCount, problems, isAdding, find, replace, fillIn, remove, addAll };
}
