import express from 'express';
import expressAsyncHandler from 'express-async-handler';
import { placeOrder, quote } from '../orderOptions.js';
import { check, sellerView } from '../checkout/pricing.js';
import actions, { deleteOrder } from '../orders/actions.js';
import { notify } from '../orders/notifications.js';
import { methods } from '../checkout/providers.js';
import coupons from '../checkout/coupons.js';
import payments from '../checkout/payments.js';
import Order from '../models/orderModel.js';
import User from '../models/userModel.js';
import Product from '../models/productModel.js';
import { isAdmin, isAuth, isSellerOrAdmin } from '../utils.js';


const orderRouter = express.Router();
orderRouter.use('/coupons', coupons);
orderRouter.use(payments);
orderRouter.use(actions);
orderRouter.get(
  '/',
  isAuth,
  isSellerOrAdmin,
  expressAsyncHandler(async (req, res) => {
    const seller = req.user.isAdmin ? req.query.seller : req.user._id;
    const filter = seller ? { $or: [{ seller }, { 'orderItems.seller': seller }] } : {};
    const orders = await Order.find(filter).populate('user', 'name').lean();
    res.send(seller ? orders.map((order) => sellerView(order, seller)).filter(Boolean) : orders);
  })
);

orderRouter.get(
  '/summary',
  isAuth,
  isAdmin,
  expressAsyncHandler(async (req, res) => {
    // Count all active orders, but recognize only collected payments net of refunds.
    const net = { $cond: [
      '$isPaid',
      { $subtract: ['$totalPrice', { $ifNull: ['$refundedPrice', 0] }] },
      0,
    ] };
    const orders = await Order.aggregate([
      { $match: { cancelledAt: null } },
      {
        $group: {
          _id: null,
          numOrders: { $sum: 1 },
          totalSales: { $sum: net },
        },
      },
    ]);
    const users = await User.aggregate([
      {
        $group: {
          _id: null,
          numUsers: { $sum: 1 },
        },
      },
    ]);
    const dailyOrders = await Order.aggregate([
      { $match: { cancelledAt: null } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          orders: { $sum: 1 },
          sales: { $sum: net },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    const productCategories = await Product.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
        },
      },
    ]);
    res.send({ users, orders, dailyOrders, productCategories });
  })
);

orderRouter.get(
  '/mine',
  isAuth,
  expressAsyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.send(orders);
  })
);

orderRouter.post('/quote', isAuth, expressAsyncHandler(async (req, res) => {
  const { prices } = await quote(req.body, null, req.user._id, true);
  res.send(prices);
}));

orderRouter.post('/', isAuth, expressAsyncHandler(async (req, res) => {
  check(methods()[req.body.paymentMethod] === true, 'Choose an available payment method.');
  const order = await placeOrder(req.body, req.user._id);
  void notify(order, 'Order placed');
  res.status(201).send({ message: 'New Order Created', order });
}));

orderRouter.get('/:id', isAuth, expressAsyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).lean();
  if (order && (req.user.isAdmin || String(order.user) === req.user._id)) return res.send(order);
  const view = order && req.user.isSeller && sellerView(order, req.user._id);
  if (view) return res.send(view);
  res.status(404).send({ message: 'Order Not Found' });
}));

orderRouter.delete(
  '/:id',
  isAuth,
  isAdmin,
  expressAsyncHandler(async (req, res) => {
    const order = await deleteOrder(req.params.id);
    res.send({ message: 'Order Deleted', order });
  })
);

orderRouter.use((error, req, res, next) => {
  if (error.status) return res.status(error.status).send({ message: error.message });
  next(error);
});

export default orderRouter;
