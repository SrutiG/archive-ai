import path from 'path';
import multer from 'multer';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = /jpeg|jpg|png|gif|webp/;

const upload = multer({
  storage: multer.memoryStorage(), // a photo reaches the disk only after its location is removed
  limits: { fileSize: MAX_PHOTO_BYTES },
  fileFilter: (_req, file, done) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (IMAGE_TYPES.test(extension) && IMAGE_TYPES.test(file.mimetype)) {
      done(null, true);
    } else {
      done(new Error('Only image files are allowed!'));
    }
  },
});

/** Reads the optional `photo` file of a form into req.file. */
export const readPhoto = upload.single('photo');
