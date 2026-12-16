import express from 'express';
import wrap from 'express-async-handler';
import multer from 'multer';
import { isAuth, isSellerOrAdmin } from '../utils.js';
import { check } from '../checkout/pricing.js';
import { isId } from '../runtime/validation.js';
import { limit } from '../runtime/http.js';
import { alerts, follow, Watch } from './alerts.js';
import { afterPurchase, catalog } from './recommendations.js';
import { rewards } from './rewards.js';
import { schedule } from './sales.js';
import { answer } from './matching.js';
import { visuallySimilar } from './images.js';

const router = express.Router();
const photo = multer({ storage: multer.memoryStorage(), limits: { files: 1, fields: 0, fileSize: 8388608 } });
router.post('/image', limit(15), photo.single('image'), wrap(async (req, res) => {
  res.send(await visuallySimilar(req.file));
}));

router.post('/assistant', limit(40), wrap(async (req, res) => {
  const { question, context = [] } = req.body;
  check(typeof question === 'string' && question.trim() && question.length <= 300, 'Enter a short shopping question.');
  check(Array.isArray(context) && context.length <= 8 && context.every(isId), 'Invalid selection.');
  res.send(answer(await catalog(), question, context));
}));

router.use(isAuth);
router.get('/purchases', wrap(async (req, res) => res.send(await afterPurchase(req.user._id))));
router.get('/rewards', wrap(async (req, res) => res.send(await rewards(req.user._id))));
router.get('/alerts', wrap(async (req, res) => res.send(await alerts(req.user._id))));
router.post('/alerts', wrap(async (req, res) => {
  await follow(req.user._id, req.body);
  res.send(await alerts(req.user._id));
}));
router.delete('/alerts/:id', wrap(async (req, res) => {
  await Watch.deleteOne({ user: req.user._id, _id: req.params.id });
  res.send(await alerts(req.user._id));
}));
router.put('/alerts/read', wrap(async (req, res) => {
  await Watch.updateMany({ user: req.user._id, unread: true }, { $set: { unread: false } });
  res.send(await alerts(req.user._id));
}));
router.put('/sales/:id', isSellerOrAdmin, wrap(async (req, res) => {
  await schedule(req.user, req.params.id, req.body);
  res.send({ ok: true });
}));

export default router;
