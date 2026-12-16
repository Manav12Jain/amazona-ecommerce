import mongoose from 'mongoose';

export const Category = mongoose.model('Category', new mongoose.Schema({
  name: { type: String, required: true, unique: true },
}));

export const Banner = mongoose.model('Banner', new mongoose.Schema({
  label: String, title: String, accent: String, text: String, action: String, target: String,
  active: Boolean,
}, { timestamps: true }));
