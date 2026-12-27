import type { RequestHandler } from 'express';
import path from 'path';
import multer from 'multer';
import { RequestError } from '../shared/requestError';

const MAX_PHOTO_MB = 10;
const IMAGE_TYPES = /jpeg|jpg|png|gif|webp/;

const upload = multer({
  storage: multer.memoryStorage(), // a photo reaches the disk only after its location is removed
  limits: { fileSize: MAX_PHOTO_MB * 1024 * 1024 },
  fileFilter: (_req, file, done) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (IMAGE_TYPES.test(extension) && IMAGE_TYPES.test(file.mimetype)) {
      done(null, true);
    } else {
      done(new RequestError(400, 'That file is not a photo we can use. Please choose a JPEG, PNG, GIF or WebP.'));
    }
  },
});

/** Reads the optional `photo` file of a form into req.file. */
export const readPhoto: RequestHandler = (req, res, next) => {
  upload.single('photo')(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    const refusal = asRefusal(error);
    if (refusal) {
      res.status(refusal.status).json({ error: refusal.message });
      return;
    }
    next(error);
  });
};

function asRefusal(error: unknown): RequestError | undefined {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return new RequestError(413, `Please choose a photo smaller than ${MAX_PHOTO_MB} MB.`);
  }
  return error instanceof RequestError ? error : undefined;
}
