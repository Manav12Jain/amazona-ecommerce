import multer from 'multer';
import express from 'express';
import wrap from 'express-async-handler';
import { isAuth, isSellerOrAdmin } from '../utils.js';
import { check } from '../checkout/pricing.js';
import { optimizeImage, storeImage } from '../runtime/images.js';

const uploadRouter = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fields: 0, parts: 2, fileSize: 8 * 1024 * 1024 },
});

uploadRouter.post('/', isAuth, isSellerOrAdmin, upload.single('image'), wrap(async (req, res) => {
  check(req.file?.buffer?.length, 'Choose an image to upload.');
  const image = await optimizeImage(req.file.buffer);
  res.type('text/plain').send(await storeImage(image));
}));

export default uploadRouter;
