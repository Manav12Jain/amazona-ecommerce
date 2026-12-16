import User from './models/userModel.js';
import jwt from 'jsonwebtoken';
import { isId } from './runtime/validation.js';

export function generateToken(user) {
  return jwt.sign({ _id: String(user._id), version: user.sessionVersion || 0 }, process.env.JWT_SECRET, {
    algorithm: 'HS256', expiresIn: '30d', audience: 'amazona', issuer: 'amazona-api',
  });
}

export async function chatAccount(token) {
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'], audience: 'amazona', issuer: 'amazona-api',
    });
  } catch {
    return null;
  }
  if (!isId(decoded._id)) return null;
  const user = await User.findById(decoded._id).select('name email isAdmin isSeller suspended sessionVersion').lean();
  if (!user || decoded.version !== (user.sessionVersion || 0)) return null;
  const { sessionVersion, ...profile } = user;
  return { ...profile, _id: String(user._id) };
}

export async function isAuth(req, res, next) {
  const bearer = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || '');
  if (!bearer) return res.status(401).send({ message: 'No Token' });
  try {
    const user = await chatAccount(bearer[1]);
    if (!user) return res.status(401).send({ message: 'Invalid Token' });
    if (user.suspended) return res.status(403).send({ message: 'Account suspended' });
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function optionalAuth(req, res, next) {
  if (!req.headers.authorization) return next();
  return isAuth(req, res, next);
}

export const isAdmin = (req, res, next) => {
  if (req.user && req.user.isAdmin) {
    next();
  } else {
    res.status(401).send({ message: 'Invalid Admin Token' });
  }
};
export const isSeller = (req, res, next) => {
  if (req.user && req.user.isSeller) {
    next();
  } else {
    res.status(401).send({ message: 'Invalid Seller Token' });
  }
};
export const isSellerOrAdmin = (req, res, next) => {
  if (req.user && (req.user.isSeller || req.user.isAdmin)) {
    next();
  } else {
    res.status(401).send({ message: 'Invalid Admin/Seller Token' });
  }
};
