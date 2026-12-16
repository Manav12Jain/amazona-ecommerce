import mongoose from 'mongoose';
const reviewSchema = new mongoose.Schema(
  {
    // Legacy reviews only have a display name, which cannot identify an account.
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', select: false },
    name: { type: String, required: true },
    hidden: Boolean,
    comment: { type: String, required: true },
    rating: { type: Number, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(document, review) {
        delete review.author;
      },
    },
  }
);
const variantSchema = new mongoose.Schema({
  size: String,
  color: String,
  storage: String,
  label: { type: String, required: true },
  image: String,
  regularPrice: Number,
  originalPrice: Number,
  price: { type: Number, required: true },
  countInStock: { type: Number, required: true },
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    image: { type: String, required: true },
    images: [String],
    specifications: [{ _id: false, name: String, value: String }],
    variants: [variantSchema],
    publication: { type: String, enum: ['Draft', 'Pending', 'Published', 'Declined'] },
    decision: { type: String, select: false },
    sellerPaused: Boolean,
    unitCost: { type: Number, min: 0, select: false },
    flash: {
      type: new mongoose.Schema({
        percent: Number, normal: Number, start: Date, end: Date, active: Boolean, changeAt: Date,
      }, { _id: false }),
    },
    basePrice: Number,
    originalPrice: Number,
    discount: { type: Number, default: 0, min: 0, max: 100 },
    brand: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    countInStock: { type: Number, required: true },
    rating: { type: Number, required: true },
    numReviews: { type: Number, required: true },
    reviews: [reviewSchema],
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    toJSON: {
      transform(document, product) {
        // Older seeded products have a count but no corresponding reviews.
        delete product.unitCost;
        delete product.decision;
        if (product.reviews) {
          product.reviews = product.reviews.filter((row) => !row.hidden);
          product.numReviews = product.reviews.length;
        }
        return product;
      },
    },
  }
);
productSchema.methods.refreshRating = function () {
  const visible = this.reviews.filter((review) => !review.hidden);
  this.numReviews = visible.length;
  this.rating = visible.length ? visible.reduce((sum, row) => sum + row.rating, 0) / visible.length : 0;
};

productSchema.index({ 'flash.changeAt': 1 }, { sparse: true });
productSchema.index({ seller: 1, _id: -1 });
productSchema.index({ category: 1, price: 1 });
productSchema.index({ publication: 1, createdAt: -1 });
productSchema.index({ discount: -1, _id: -1 });
const Product = mongoose.model('Product', productSchema);

export default Product;
