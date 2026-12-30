import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { readPhoto } from '../http/photoUpload';
import { itemLimiter } from '../security/rateLimits';
import { addOwnPhoto, deleteOwnPhoto, deletePicturesOfUser, listOwnPhotos } from '../services/ownPhotos';

const router = express.Router();

router.get('/', handle('Failed to load your photos', async (req, res) => {
  res.json(await listOwnPhotos(getUserFromRequest(req)));
}));

router.post('/', itemLimiter, readPhoto, handle('Failed to save your photo', async (req, res) => {
  await addOwnPhoto(getUserFromRequest(req), req.body.kind, req.file?.buffer);
  res.status(201).json({ message: 'Photo saved' });
}));

router.delete('/pictures', handle('Failed to delete the pictures of you', async (req, res) => {
  await deletePicturesOfUser(getUserFromRequest(req));
  res.json({ message: 'Pictures deleted' });
}));

router.delete('/:id', handle('Failed to delete your photo', async (req, res) => {
  await deleteOwnPhoto(getUserFromRequest(req), req.params.id);
  res.json({ message: 'Photo deleted' });
}));

export default router;
