import express from 'express';
import expressAsyncHandler from 'express-async-handler';
import bcrypt from 'bcryptjs';
import { allowSeed } from '../runtime/config.js';
import { validateAccount } from '../runtime/validation.js';
import addresses from '../checkout/addresses.js';
import User from '../models/userModel.js';
import { generateToken, isAdmin, isAuth, optionalAuth } from '../utils.js';

const userRouter = express.Router();
userRouter.use('/addresses', addresses);
userRouter.get('/session', isAuth, (req, res) => res.send(req.user));

function sessionResponse(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    isAdmin: user.isAdmin,
    isSeller: user.isSeller,
    token: generateToken(user),
  };
}

userRouter.get(
  '/top-sellers',
  expressAsyncHandler(async (req, res) => {
    const topSellers = await User.find({ isSeller: true, suspended: { $ne: true } })
      .select('seller name')
      .sort({ 'seller.rating': -1 })
      .limit(3);
    res.send(topSellers);
  })
);

userRouter.get(
  '/seed', allowSeed,
  expressAsyncHandler(async (req, res) => {
    const { default: data } = await import('../data.js');
    const createdUsers = await User.insertMany(data.users);
    res.send({ createdUsers });
  })
);

userRouter.post(
  '/signin', validateAccount('signin'),
  expressAsyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email });
    if (user && await bcrypt.compare(req.body.password, user.password)) {
      if (user.suspended) return res.status(403).send({ message: 'Account suspended' });
      res.send(sessionResponse(user));
      return;
    }
    res.status(401).send({ message: 'Invalid email or password' });
  })
);

userRouter.post(
  '/register', validateAccount('register'),
  expressAsyncHandler(async (req, res) => {
    const user = new User({
      name: req.body.name,
      email: req.body.email,
      password: await bcrypt.hash(req.body.password, 12),
    });
    const createdUser = await user.save();
    res.send(sessionResponse(createdUser));
  })
);

userRouter.get(
  '/:id', optionalAuth,
  expressAsyncHandler(async (req, res) => {
    const privateView = req.user?.isAdmin || req.user?._id === req.params.id;
    // Public seller pages use this contact email for their existing mail link.
    const user = privateView ? await User.findById(req.params.id) :
      await User.findOne({ _id: req.params.id, isSeller: true, suspended: { $ne: true } })
        .select('seller name email isSeller');
    if (user) {
      res.send(user);
    } else {
      res.status(404).send({ message: 'User Not Found' });
    }
  })
);
userRouter.put(
  '/profile',
  isAuth, validateAccount('profile'),
  expressAsyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id);
    if (user) {
      user.name = req.body.name || user.name;
      user.email = req.body.email || user.email;
      if (user.isSeller) {
        user.seller.name = req.body.sellerName || user.seller.name;
        user.seller.logo = req.body.sellerLogo || user.seller.logo;
        user.seller.description =
          req.body.sellerDescription || user.seller.description;
      }
      if (req.body.password) {
        user.password = await bcrypt.hash(req.body.password, 12);
        user.sessionVersion = (user.sessionVersion || 0) + 1;
      }
      const updatedUser = await user.save();
      if (req.body.password) req.app.get('io')?.in('account:' + user.id).disconnectSockets(true);
      res.send(sessionResponse(updatedUser));
    }
  })
);

userRouter.get(
  '/',
  isAuth,
  isAdmin,
  expressAsyncHandler(async (req, res) => {
    const users = await User.find({});
    res.send(users);
  })
);

userRouter.delete(
  '/:id',
  isAuth,
  isAdmin,
  expressAsyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (user) {
      if (user.email === 'admin@example.com') {
        res.status(400).send({ message: 'Can Not Delete Admin User' });
        return;
      }
      await user.deleteOne();
      req.app.get('io')?.in('account:' + user.id).disconnectSockets(true);
      res.send({ message: 'User Deleted', user });
    } else {
      res.status(404).send({ message: 'User Not Found' });
    }
  })
);

userRouter.put(
  '/:id',
  isAuth,
  isAdmin, validateAccount('admin'),
  expressAsyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (user) {
      user.name = req.body.name || user.name;
      user.email = req.body.email || user.email;
      if (user.suspended && req.body.isAdmin) {
        return res.status(409).send({ message: 'Reactivate this account first.' });
      }
      user.isSeller = Boolean(req.body.isSeller);
      user.isAdmin = Boolean(req.body.isAdmin);
      const updatedUser = await user.save();
      req.app.get('io')?.in('account:' + user.id).disconnectSockets(true);
      res.send({ message: 'User Updated', user: updatedUser });
    } else {
      res.status(404).send({ message: 'User Not Found' });
    }
  })
);

export default userRouter;
