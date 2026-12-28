import { useRef, useState } from 'react';
import { reportFailure } from '../utils/errorReports';
import { findItems } from '../utils/findItems';
import type { ItemFormValues } from '../utils/itemForm';
import { doesPhotoOpen } from '../utils/photoLoading';
import type { ItemPhoto } from './useItemPhoto';

export type ShopPage = ReturnType<typeof useShopPage>;

interface ShopPageOptions {
  /** The link that is saved already, which is read only when the user asks. */
  savedLink: string;
  photo: ItemPhoto;
  onDetails: (details: ItemFormValues) => void;
}

type Outcome = { tone: 'success' | 'error'; text: string };

export const isWebPage = (link: string) => /^https?:\/\/\S+$/i.test(link);

const describeOutcome = (hasShopPhoto: boolean, isPhotoUsed: boolean) => {
  if (isPhotoUsed) return "We used the shop's photo, and filled in details that were missing.";
  return hasShopPhoto
    ? 'We filled in details that were missing, and kept your photo.'
    : 'We filled in details that were missing, but found no photo on this page that opens.';
};

/** Fills in an item's form from the shop's page that the user links to. */
export function useShopPage({ savedLink, photo, onDetails }: ShopPageOptions) {
  const [isReading, setIsReading] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const lastLink = useRef(savedLink);
  // Counts the reads, so that the answer of one that was stopped is ignored
  const currentRead = useRef(0);

  const read = async (link: string, replacesPhoto: boolean) => {
    const thisRead = ++currentRead.current;
    lastLink.current = link;
    setIsReading(true);
    setOutcome(null);
    try {
      const [listed] = await findItems({ kind: 'link', url: link });
      if (listed.isNamedByLink) {
        throw new Error('The shop page did not open');
      }
      const shopPhoto = listed.imageUrl && (await doesPhotoOpen(listed.imageUrl)) ? listed.imageUrl : undefined;
      if (thisRead !== currentRead.current) return;
      const isPhotoUsed = Boolean(shopPhoto) && (replacesPhoto || !photo.preview);
      if (shopPhoto && isPhotoUsed) {
        photo.chooseFromShop(shopPhoto);
      }
      // Nobody checks a guess at the material here, so it must not pass for the user's answer
      onDetails(listed.isMaterialGuessed ? { ...listed.values, fabrics: [] } : listed.values);
      setOutcome({ tone: 'success', text: describeOutcome(Boolean(shopPhoto), isPhotoUsed) });
    } catch (error) {
      if (thisRead !== currentRead.current) return;
      reportFailure("Could not read an item's shop page", error);
      setOutcome({ tone: 'error', text: "We couldn't read this page. You can still save the link." });
    }
    setIsReading(false);
  };

  return {
    isReading,
    outcome,
    /** Keeps a photo that the user can see, because it may be their own. */
    readNewLink: (link: string) => {
      if (isWebPage(link) && link !== lastLink.current) {
        void read(link, false);
      }
    },
    /** For when the user asks for the page's photo. */
    takeAll: (link: string) => void read(link, true),
    stop: () => {
      currentRead.current++;
      setIsReading(false);
    },
  };
}
