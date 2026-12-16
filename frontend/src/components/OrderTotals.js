import React from 'react';

export default function OrderTotals({
  couponCode, pointsUsed, discountPrice, giftPrice, delivery,
  itemsPrice,
  shippingPrice,
  taxPrice,
  totalPrice,
  checkout = false,
}) {
  const freeClass = checkout ? 'free-shipping' : 'free';
  return (
    <>
      <div className="summary-row">
        <span>Items</span>
        <strong>${itemsPrice.toFixed(2)}</strong>
      </div>
      {discountPrice > 0 && (
        <div className="summary-row coupon-savings">
          <span>{pointsUsed ? 'Rewards · ' + pointsUsed + ' points' : 'Coupon ' + couponCode}</span>
          <strong>-${discountPrice.toFixed(2)}</strong>
        </div>
      )}
      {giftPrice > 0 && (
        <div className="summary-row"><span>Gift wrapping</span><strong>${giftPrice.toFixed(2)}</strong></div>
      )}
      <div className="summary-row">
        <span>{delivery === 'Express' ? 'Express shipping' : 'Shipping'}</span>
        <strong className={shippingPrice === 0 ? freeClass : ''}>
          {shippingPrice === 0 ? 'FREE' : `$${shippingPrice.toFixed(2)}`}
        </strong>
      </div>
      <div className="summary-row">
        <span>Tax</span>
        <strong>${taxPrice.toFixed(2)}</strong>
      </div>
      <div className="summary-divider" />
      <div className={checkout ? 'place-order-total' : 'summary-total'}>
        <span>Total</span>
        <strong>${totalPrice.toFixed(2)}</strong>
      </div>
    </>
  );
}
