/** Folder and file names in storage. Changing this breaks the links to stock photos that already exist. */
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[\/\\]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\-_]/g, '');
}
