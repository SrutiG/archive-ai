import path from 'path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { UPLOADS_DIR } from '../services/photos';
import { isSupabaseConfigured } from '../supabaseStorage';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = /jpeg|jpg|png|gif|webp/;

const localStorage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (_req, file, done) => done(null, `${uuidv4()}-${file.originalname}`),
});

const upload = multer({
  storage: isSupabaseConfigured() ? multer.memoryStorage() : localStorage,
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
