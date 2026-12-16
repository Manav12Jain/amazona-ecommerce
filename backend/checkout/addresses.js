import express from 'express';
import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import { isAuth } from '../utils.js';

const addressSchema = new mongoose.Schema({
  fullName: String, address: String, city: String, postalCode: String, country: String,
  lat: Number, lng: Number,
});
const AddressBook = mongoose.model('AddressBook', new mongoose.Schema({
  _id: mongoose.Schema.Types.ObjectId,
  entries: [addressSchema],
}, { optimisticConcurrency: true }));

export function cleanAddress(input) {
  const address = {};
  for (const field of ['fullName', 'address', 'city', 'postalCode', 'country']) {
    const value = input?.[field];
    if (typeof value !== 'string' || !value.trim() || value.length > 300) return null;
    address[field] = value.trim();
  }
  if (Number.isFinite(input.lat) && Number.isFinite(input.lng)) {
    address.lat = input.lat;
    address.lng = input.lng;
  }
  return address;
}

const addresses = express.Router();
addresses.use(isAuth);
addresses.get('/', asyncHandler(async (req, res) => {
  const book = await AddressBook.findById(req.user._id);
  res.send(book?.entries || []);
}));

// The first entry is the default. All changes are scoped to the authenticated account.
addresses.route('/:id?').post(asyncHandler(save)).put(asyncHandler(save)).delete(asyncHandler(save));
async function save(req, res) {
  const book = await AddressBook.findById(req.user._id) || new AddressBook({ _id: req.user._id });
  const row = book.entries.id(req.params.id);
  if (req.method !== 'POST' && !row) return res.status(404).send({ message: 'Address not found.' });
  if (req.method === 'DELETE') {
    book.entries.pull(row._id);
  } else {
    const fields = cleanAddress(req.body);
    if (!fields) return res.status(400).send({ message: 'Enter a complete shipping address.' });
    if (req.method === 'POST') {
      book.entries.push(fields);
    } else {
      row.set({ ...fields, lat: fields.lat, lng: fields.lng });
      if (req.body.makeDefault) {
        const value = row.toObject();
        book.entries.pull(row._id);
        book.entries.unshift(value);
      }
    }
  }
  try {
    await book.save();
    res.send(book.entries);
  } catch (error) {
    if (error.name !== 'VersionError' && error.code !== 11000) throw error;
    res.status(409).send({ message: 'Addresses changed in another tab. Reload to see the changes.' });
  }
}
export default addresses;
