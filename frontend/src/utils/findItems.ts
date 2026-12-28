import type { WardrobeItem } from '../App';
import { apiPost, apiUpload } from './api';
import { toFormValues, type ItemFormValues } from './itemForm';
import { preparePhoto, type PhotoArea } from './preparePhoto';

/** What the server read from a photo, a link or a list. It is not saved yet. */
type ItemAnswer = Omit<WardrobeItem, 'id' | 'createdAt' | 'imageUrl'> & { imageUrl?: string; photoArea?: PhotoArea; isNamedByLink?: boolean };

/** An item that the user can check before adding it. */
export interface FoundItem {
  key: string;
  values: ItemFormValues;
  isMaterialGuessed: boolean;
  /** Set when the shop's page did not open, so that the name comes from the link. */
  isNamedByLink?: boolean;
  /** A shop's picture. */
  imageUrl?: string;
  /** The user's own picture, and an address to show it by. */
  photo?: File;
  photoUrl?: string;
}

export type Source = { kind: 'photo'; photo: File } | { kind: 'link'; url: string } | { kind: 'list'; text: string };

const LINK = /https?:\/\/[^\s,]+/gi;

/** Splits what was typed into shop links and a list of clothes. */
export function readSources(text: string): Source[] {
  const links = [...new Set(text.match(LINK) ?? [])];
  const list = text.replace(LINK, ' ').trim();
  const sources: Source[] = links.map(url => ({ kind: 'link', url }));
  // Commas that stood between links are not a list
  return /\w/.test(list) ? [...sources, { kind: 'list', text: list }] : sources;
}

/** Finds the items in one photo, link or list. Throws with words for the user when it cannot. */
export async function findItems(source: Source): Promise<FoundItem[]> {
  switch (source.kind) {
    case 'link':
      return (await readAnswer(apiPost('/api/found-items/from-link', { url: source.url }))).map(answer => toFoundItem(answer));
    case 'list':
      return (await readAnswer(apiPost('/api/found-items/from-text', { text: source.text }))).map(answer => toFoundItem(answer));
    case 'photo':
      return findItemsInPhoto(source.photo);
  }
}

async function findItemsInPhoto(original: File): Promise<FoundItem[]> {
  const photo = await preparePhoto(original).catch(() => {
    throw new Error("Your browser can't open this photo. Try a JPEG or PNG.");
  });
  const form = new FormData();
  form.append('photo', photo);
  const answers = await readAnswer(apiUpload('/api/found-items/from-photo', form));
  return Promise.all(
    answers.map(async ({ photoArea, ...answer }) => toFoundItem(answer, photoArea ? await preparePhoto(photo, photoArea) : photo))
  );
}

export async function readAnswer(request: Promise<Response>): Promise<ItemAnswer[]> {
  const response = await request;
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error);
  }
  return body.items;
}

/** A guess at the material counts as the answer, because the user sees it before adding the item. */
export function toFoundItem(answer: ItemAnswer, photo?: File): FoundItem {
  const { fabrics = [], likelyFabrics = [], imageUrl, isNamedByLink } = answer;
  const isMaterialGuessed = fabrics.length === 0 && likelyFabrics.length > 0;
  return {
    key: crypto.randomUUID(),
    values: toFormValues(isMaterialGuessed ? { ...answer, fabrics: likelyFabrics } : answer),
    isMaterialGuessed,
    isNamedByLink,
    imageUrl,
    photo,
    photoUrl: photo && URL.createObjectURL(photo),
  };
}
