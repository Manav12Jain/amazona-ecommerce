import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    suspended: Boolean,
    redeemUntil: { type: Date, select: false },
    sessionVersion: { type: Number, default: 0 },
    application: {
      type: new mongoose.Schema({
        name: String, description: String, status: String, note: String,
      }, { _id: false }),
      select: false,
    },
    isAdmin: { type: Boolean, default: false, required: true },
    isSeller: { type: Boolean, default: false, required: true },
    seller: {
      name: String,
      logo: String,
      description: String,
      rating: { type: Number, default: 0, required: true },
      numReviews: { type: Number, default: 0, required: true },
    },
  },
  {
    timestamps: true,
    toJSON: { transform(doc, user) {
      delete user.password;
      delete user.sessionVersion;
      delete user.application;
      return user;
    } },
  }
);
userSchema.index({ isSeller: 1, 'seller.rating': -1 });
userSchema.index({ 'application.status': 1 }, { sparse: true });
const User = mongoose.model('User', userSchema);
export default User;
