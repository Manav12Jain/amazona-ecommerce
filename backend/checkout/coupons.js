import express from 'express';
import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import { isAdmin, isAuth } from '../utils.js';

export const Coupon = mongoose.model('Coupon', new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  type: { type: String, enum: ['percent', 'fixed'], required: true },
  value: { type: Number, required: true },
  minimum: { type: Number, default: 0 },
  expiresAt: Date,
  active: { type: Boolean, default: true },
}, { timestamps: true }));

export const normalizeCode = (input) => typeof input === 'string' ? input.trim().toUpperCase() : '';

const coupons = express.Router();
coupons.use(isAuth, isAdmin);
coupons.get('/', asyncHandler(async (req, res) => {
  res.send(await Coupon.find().sort({ createdAt: -1 }));
}));
coupons.post('/', asyncHandler(async (req, res) => {
  const { type, value, minimum = 0, expires } = req.body;
  const code = normalizeCode(req.body.code);
  const expiresAt = expires ? new Date(expires + 'T23:59:59.999Z') : undefined;
  const amount = (n) => Number.isFinite(n) && n >= 0 && n <= 1000000 && Number(n.toFixed(2)) === n;
  if (!/^[A-Z0-9_-]{3,32}$/.test(code) || !['percent', 'fixed'].includes(type)
      || !amount(value) || !value || (type === 'percent' && value > 100)
      || !amount(minimum) || (expires && !(expiresAt > new Date()))) {
    return res.status(400).send({ message: 'Check the code, discount, minimum and expiry date.' });
  }
  try {
    res.status(201).send(await Coupon.create({ code, type, value, minimum, expiresAt }));
  } catch (error) {
    if (error.code !== 11000) throw error;
    res.status(409).send({ message: 'That code already exists.' });
  }
}));
coupons.put('/:id', asyncHandler(async (req, res) => {
  if (typeof req.body.active !== 'boolean') return res.sendStatus(400);
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, { active: req.body.active }, { returnDocument: 'after' });
  if (!coupon) return res.status(404).send({ message: 'Coupon not found.' });
  res.send(coupon);
}));
export default coupons;
