import mongoose from 'mongoose';

const listItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    list: { type: String, enum: ['wishlist', 'saved'], required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    qty: { type: Number, min: 1, default: 1 },
    // Keep separate quantities without replacing the existing product-level index.
    choices: { type: Map, of: Number },
  },
  { timestamps: true }
);

listItemSchema.index({ user: 1, updatedAt: -1 });
listItemSchema.index({ user: 1, list: 1, product: 1 }, { unique: true });

export default mongoose.model('ListItem', listItemSchema);
