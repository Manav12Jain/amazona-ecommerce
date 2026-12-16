import { catalogFilter } from '../catalog.js';
import express from 'express';
import expressAsyncHandler from 'express-async-handler';
import ListItem from '../models/listItemModel.js';
import Product from '../models/productModel.js';
import { isAuth } from '../utils.js';

const listRouter = express.Router();
listRouter.use(isAuth);

listRouter.get(
  '/',
  expressAsyncHandler(async (req, res) => {
    const items = await ListItem.find({ user: req.user._id })
      .sort({ updatedAt: -1 })
      .populate({ path: 'product', match: catalogFilter,
        select: 'name image price originalPrice discount countInStock variants' })
      .lean();
    const lists = { wishlist: [], saved: [] };
    for (const { list, product, qty, choices } of items) {
      if (!product) continue;
      const { variants = [], ...summary } = product;
      if (!choices) {
        lists[list].push({ ...summary, qty, hasVariants: variants.length > 0 });
        continue;
      }
      for (const [variantId, quantity] of Object.entries(choices)) {
        const variant = variants.find((row) => String(row._id) === variantId);
        lists.saved.push({
          ...summary, variantId, qty: quantity,
          variantLabel: variant?.label || 'Option unavailable',
          price: variant?.price ?? product.price,
          originalPrice: variant?.originalPrice,
          image: variant?.image || product.image,
          countInStock: variant?.countInStock ?? 0,
        });
      }
    }
    res.send(lists);
  })
);

listRouter
  .route('/:list(wishlist|saved)/:product([a-fA-F0-9]{24})')
  .all((req, res, next) => {
    const { variant } = req.query;
    if (variant !== undefined && (req.params.list !== 'saved' ||
        typeof variant !== 'string' || !/^[a-f0-9]{24}$/.test(variant))) {
      return res.status(400).send({ message: 'Invalid product option.' });
    }
    next();
  })
  .put(
    expressAsyncHandler(async (req, res) => {
      const { list, product } = req.params;
      const { variant } = req.query;
      const qty = list === 'saved' ? req.body.qty : 1;
      if (!Number.isSafeInteger(qty) || qty < 1) {
        return res.status(400).send({ message: 'Invalid quantity' });
      }
      const filter = { _id: product };
      if (variant) filter['variants._id'] = variant;
      else if (list === 'saved') filter['variants.0'] = { $exists: false };
      if (!(await Product.exists({ ...filter, ...catalogFilter }))) {
        return res.status(404).send({ message: 'Product or option no longer available' });
      }
      const update = variant
        ? { $set: { [`choices.${variant}`]: qty } }
        : { $set: { qty }, $unset: { choices: 1 } };
      await ListItem.updateOne({ user: req.user._id, list, product }, update, { upsert: true });
      res.sendStatus(204);
    })
  )
  .delete(
    expressAsyncHandler(async (req, res) => {
      const { list, product } = req.params;
      const { variant } = req.query;
      const filter = { user: req.user._id, list, product };
      if (variant) {
        await ListItem.updateOne(filter, { $unset: { [`choices.${variant}`]: 1 } });
        await ListItem.deleteOne({ ...filter, choices: {} });
      } else {
        await ListItem.deleteOne(filter);
      }
      res.sendStatus(204);
    })
  );

export default listRouter;
