import express from 'express';
import expressAsyncHandler from 'express-async-handler';
import { applySale } from '../shopping/sales.js';
import { trackPrices } from '../shopping/alerts.js';
import business from '../business/router.js';
import { setPublication } from '../business/listings.js';
import discovery from './discoveryRouter.js';
import { catalogFilter, draftFields, extraFilters, searchFilter } from '../catalog.js';
import { allowSeed } from '../runtime/config.js';
import { validateListing } from '../runtime/validation.js';
import Product from '../models/productModel.js';
import { productOptions } from '../productOptions.js';
import User from '../models/userModel.js';
import { isAdmin, isAuth, isSellerOrAdmin } from '../utils.js';

const productRouter = express.Router();

productRouter.use('/business', business);
productRouter.use(discovery);
productRouter.get('/manage/:id', isAuth, isSellerOrAdmin, expressAsyncHandler(async (req, res) => {
  const filter = req.user.isAdmin ? {} : { seller: req.user._id };
  const product = await Product.findOne({ ...filter, _id: req.params.id }).select('+unitCost +decision');
  if (!product) return res.status(404).send({ message: 'Product not found.' });
  res.send({ ...product.toJSON(), discount: product.flash?.normal ?? product.discount, unitCost: product.unitCost, decision: product.decision });
}));

const listProducts = expressAsyncHandler(async (req, res) => {
  const pageSize = 3;
  const page = Number(req.query.pageNumber) || 1;
  const name = req.query.name || '';
  const category = req.query.category || '';
  const seller = req.user && !req.user.isAdmin ? req.user._id : req.query.seller;
  const order = req.query.order || '';
  const min =
    req.query.min && Number(req.query.min) !== 0 ? Number(req.query.min) : 0;
  const max =
    req.query.max && Number(req.query.max) !== 0 ? Number(req.query.max) : 0;
  const rating =
    req.query.rating && Number(req.query.rating) !== 0
      ? Number(req.query.rating)
      : 0;

  const nameFilter = searchFilter(name);
  const sellerFilter = seller ? { seller } : {};
  const categoryFilter = category ? { category } : {};
  const priceFilter = min && max ? { price: { $gte: min, $lte: max } } : {};
  const ratingFilter = rating ? { rating: { $gte: rating } } : {};
  const sortOrder =
    order === 'lowest'
      ? { price: 1 }
      : order === 'highest'
      ? { price: -1 }
      : order === 'toprated'
      ? { rating: -1 }
      : { _id: -1 };
  const filters = {
    ...(req.user ? {} : catalogFilter),
    ...sellerFilter,
    ...nameFilter,
    ...categoryFilter,
    ...priceFilter,
    ...ratingFilter,
    ...extraFilters(req.query),
  };
  const count = await Product.countDocuments(filters);
  const products = await Product.find(filters)
    .populate('seller', 'seller.name seller.logo')
    .sort(sortOrder)
    .skip(pageSize * (page - 1))
    .limit(pageSize);
  res.send({ products, page, pages: Math.ceil(count / pageSize), count });
});

productRouter.get('/', listProducts);
productRouter.get('/manage', isAuth, isSellerOrAdmin, listProducts);

productRouter.get(
  '/categories',
  expressAsyncHandler(async (req, res) => {
    const categories = await Product.find(catalogFilter).distinct('category');
    res.send(categories);
  })
);

productRouter.get(
  '/seed', allowSeed,
  expressAsyncHandler(async (req, res) => {
    const { default: data } = await import('../data.js');
    const seller = await User.findOne({ isSeller: true });
    if (seller) {
      const products = data.products.map((product) => ({
        ...product,
        seller: seller._id,
      }));
      const createdProducts = await Product.insertMany(products);
      res.send({ createdProducts });
    } else {
      res
        .status(500)
        .send({ message: 'No seller found. first run /api/users/seed' });
    }
  })
);

productRouter.get(
  '/:id',
  expressAsyncHandler(async (req, res) => {
    const product = await Product.findOne({ ...catalogFilter, _id: req.params.id }).populate(
      'seller',
      'seller.name seller.logo seller.rating seller.numReviews'
    );
    if (product) {
      res.send(product);
    } else {
      res.status(404).send({ message: 'Product Not Found' });
    }
  })
);

productRouter.post(
  '/',
  isAuth,
  isSellerOrAdmin,
  expressAsyncHandler(async (req, res) => {
    const product = new Product({
      name: 'sample name ' + Date.now(),
      seller: req.user._id,
      publication: 'Draft',
      ...draftFields,
      rating: 0,
      numReviews: 0,
    });
    const createdProduct = await product.save();
    res.send({ message: 'Product Created', product: createdProduct });
  })
);
productRouter.put(
  '/:id',
  isAuth,
  isSellerOrAdmin,
  validateListing,
  expressAsyncHandler(async (req, res) => {
    const productId = req.params.id;
    const product = await Product.findById(productId).select('+unitCost +decision');
    if (product) {
      if (!req.user.isAdmin && String(product.seller) !== req.user._id) {
        return res.status(403).send({ message: 'This product belongs to another seller.' });
      }
      if (req.body.version !== undefined && req.body.version !== product.__v) {
        return res.status(409).send({ message: 'Inventory has changed. Reload before saving.' });
      }
      if (!product.publication && /^sample name \d+$/.test(product.name)) {
        product.publication = 'Draft';
      }
      const stock = Number(req.body.countInStock);
      if (!Number.isSafeInteger(stock) || stock < 0) {
        return res.status(400).send({ message: 'Stock must be a non-negative whole number.' });
      }
      try {
        product.set(productOptions(product, req.body));
        if (product.flash) {
          if (product.discount >= product.flash.percent) {
            return res.status(400).send({ message: 'Keep the regular discount below the flash sale or end the sale first.' });
          }
          product.flash.normal = product.discount;
          applySale(product);
        }
      } catch (error) {
        return res.status(400).send({ message: error.message });
      }
      product.name = req.body.name;
      product.image = req.body.image;
      product.category = req.body.category;
      product.brand = req.body.brand;
      product.description = req.body.description;
      try {
        setPublication(product, req.body, req.user.isAdmin);
      } catch (error) {
        return res.status(400).send({ message: error.message });
      }
      if (!product.name?.trim() || !product.image?.trim() || !product.category?.trim() ||
          !product.brand?.trim() || !product.description?.trim()) {
        return res.status(400).send({ message: 'Complete all required listing fields.' });
      }
      const updatedProduct = await product.save();
      await trackPrices(updatedProduct);
      res.send({ message: 'Product Updated', product: updatedProduct });
    } else {
      res.status(404).send({ message: 'Product Not Found' });
    }
  })
);

productRouter.delete(
  '/:id',
  isAuth,
  isAdmin,
  expressAsyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (product) {
      await product.deleteOne();
      res.send({ message: 'Product Deleted', product });
    } else {
      res.status(404).send({ message: 'Product Not Found' });
    }
  })
);

productRouter.post(
  '/:id/reviews',
  isAuth,
  expressAsyncHandler(async (req, res) => {
    const productId = req.params.id;
    for (let attempt = 0; ; attempt++) {
      const product = await Product.findOne({ ...catalogFilter, _id: productId }).select('+reviews.author');
      if (!product) return res.status(404).send({ message: 'Product Not Found' });
      if (product.reviews.some((review) => review.author?.equals(req.user._id))) {
        return res
          .status(400)
          .send({ message: 'You already submitted a review' });
      }
      const { comment, rating } = req.body;
      if (typeof comment !== 'string' || !comment.trim() || comment.length > 5000 ||
          !['number', 'string'].includes(typeof rating) || ![1, 2, 3, 4, 5].includes(Number(rating))) {
        return res.status(400).send({ message: 'Enter a comment and select a rating from 1 to 5.' });
      }
      product.reviews.push({
        author: req.user._id,
        name: req.user.name,
        rating: Number(rating),
        comment,
      });
      product.refreshRating();
      try {
        await product.save();
      } catch (error) {
        // Another review may have landed first. Recheck ownership and the rating on fresh data.
        if (error.name === 'VersionError' && attempt < 4) continue;
        throw error;
      }
      return res.status(201).send({
        message: 'Review Created',
        review: product.reviews.at(-1),
      });
    }
  })
);

export default productRouter;
