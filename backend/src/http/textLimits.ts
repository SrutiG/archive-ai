import type { NextFunction, Request, Response } from 'express';

const MAX_TEXT_LENGTH = 2_000;
const MAX_LIST_LENGTH = 10_000;

/** Refuses forms with very long fields. Most of what people type is sent to the AI, which bills by length. */
export function limitText(req: Request, res: Response, next: NextFunction) {
  for (const [field, value] of Object.entries(req.body ?? {})) {
    if (field === 'product') continue; // createItemFromProduct shortens these, because shops write them
    const isTooLong =
      typeof value === 'string'
        ? value.length > MAX_TEXT_LENGTH
        : (JSON.stringify(value) ?? '').length > MAX_LIST_LENGTH;
    if (isTooLong) {
      return res.status(400).json({ error: `Please shorten the "${field}" field.` });
    }
  }
  next();
}
