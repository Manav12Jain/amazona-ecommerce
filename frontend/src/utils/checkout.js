export const cash = 'Cash on Delivery';
export const mixedCart = (items) => new Set(items.map((line) => line.seller?._id || line.seller)).size > 1;
export const paymentIcon = (method) => method === cash ? '$' : method[0];
