import mongoose from 'mongoose';

const refundSchema = new mongoose.Schema({
  amount: Number, status: String, providerId: String, completedAt: Date,
});
const requestSchema = new mongoose.Schema({
  item: mongoose.Schema.Types.ObjectId, kind: String, qty: Number, reason: String, amount: Number,
  status: String, note: String, restocked: Boolean, tracking: String, refund: refundSchema,
}, { timestamps: true });

const orderSchema = new mongoose.Schema(
  {
    costs: { type: [Number], default: undefined, select: false },
    orderItems: [
      {
        name: { type: String, required: true },
        qty: { type: Number, required: true },
        seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        sellerName: String,
        variantId: mongoose.Schema.Types.ObjectId,
        variantLabel: String,
        originalPrice: Number,
        discount: Number,
        image: { type: String, required: true },
        price: { type: Number, required: true },
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
          required: true,
        },
      },
    ],
    shippingAddress: {
      fullName: { type: String, required: true },
      address: { type: String, required: true },
      city: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, required: true },
      lat: Number,
      lng: Number,
    },
    paymentMethod: { type: String, required: true },
    delivery: String,
    giftWrap: Boolean,
    giftPrice: Number,
    couponCode: String,
    pointsUsed: Number,
    discountPrice: Number,
    paymentSession: { type: String, select: false },
    paymentResult: {
      id: String,
      status: String,
      update_time: String,
      email_address: String,
    },
    itemsPrice: { type: Number, required: true },
    shippingPrice: { type: Number, required: true },
    taxPrice: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isPaid: { type: Boolean, default: false },
    paidAt: { type: Date },
    actionUntil: { type: Date, select: false },
    progress: [{ _id: false, stage: String, at: Date }],
    cancelledAt: Date,
    requests: [requestSchema],
    refund: refundSchema,
    refundedPrice: Number,
    isDelivered: { type: Boolean, default: false },
    deliveredAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: { transform(doc, order) {
      delete order.costs;
      return order;
    } },
  }
);
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ 'orderItems.seller': 1, updatedAt: -1 });
orderSchema.index({ seller: 1, updatedAt: -1 });
orderSchema.index({ isPaid: 1, cancelledAt: 1, paidAt: -1 });
orderSchema.index({ paymentSession: 1 }, { sparse: true });
const Order = mongoose.model('Order', orderSchema);
export default Order;
