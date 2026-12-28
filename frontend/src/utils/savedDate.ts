export const formatSavedDate = (createdAt: string): string =>
  `Saved ${new Date(createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}`;
