import React, { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import Axios from 'axios';
import { authConfig, getErrorMessage } from '../utils/api';
import MessageBox from './MessageBox';
import OrderTotals from './OrderTotals';

export default function CheckoutOptions({ items, onSubmit, loading }) {
  const token = useSelector((state) => state.userSignin.userInfo?.token);
  const [delivery, setDelivery] = useState('Standard');
  const [giftWrap, setGiftWrap] = useState(false);
  const [points, setPoints] = useState(0);
  const [code, setCode] = useState('');
  const [coupon, setCoupon] = useState('');
  const [result, setResult] = useState({});
  const [couponError, setCouponError] = useState('');
  const [retry, setRetry] = useState(0);

  const request = useMemo(() => ({ orderItems: items, delivery, giftWrap, couponCode: coupon, pointsUsed: points }),
    [items, delivery, giftWrap, coupon, points]);

  useEffect(() => {
    if (!request.orderItems.length || !token) return;
    let active = true;
    Axios.post('/api/orders/quote', request, authConfig(token)).then(({ data }) => {
      if (active) setResult({ request, prices: data });
    }).catch((err) => {
      if (!active) return;
      if (request.pointsUsed) {
        setCouponError(getErrorMessage(err));
        setPoints(0);
      } else if (request.couponCode) {
        setCouponError(getErrorMessage(err));
        setCoupon('');
      } else setResult({ request, error: getErrorMessage(err) });
    });
    return () => { active = false; };
  }, [request, token, retry]);

  const apply = (event) => {
    event.preventDefault();
    setCouponError('');
    setCoupon(coupon ? '' : code.trim().toUpperCase());
    if (coupon) setCode('');
  };
  const { prices, error } = result.request === request ? result : {};
  const usable = Math.floor(Math.min(result.prices?.availablePoints || 0, result.prices?.itemsPrice * 100) / 100) * 100;
  return (
    <>
      <div className="checkout-extra order-options">
        <label>Delivery speed
          <select value={delivery} disabled={loading} onChange={(e) => setDelivery(e.target.value)}>
            <option>Standard</option>
            <option value="Express">Express (+$10)</option>
          </select>
        </label>
        <label className="gift-option">
          <input type="checkbox" checked={giftWrap} disabled={loading}
            onChange={(e) => setGiftWrap(e.target.checked)} />
          Gift wrapping (+$5)
        </label>
        <form onSubmit={apply}>
          <input disabled={Boolean(points)} aria-label="Coupon code" placeholder="Coupon code" maxLength="32"
            value={coupon || code} readOnly={Boolean(coupon)} onChange={(e) => setCode(e.target.value)} />
          <button className="list-link" disabled={loading || Boolean(points) || (!coupon && !code.trim())}>
            {coupon ? 'Remove' : 'Apply'}
          </button>
        </form>
        {!coupon && (usable > 0 || points > 0) && (
          <label className="gift-option">
            <input type="checkbox" checked={Boolean(points)} disabled={loading || !prices}
              onChange={(e) => { setCouponError(''); setPoints(e.target.checked ? usable : 0); }} />
            Use {points || usable} points for ${((points || usable) / 100).toFixed(2)} off
          </label>
        )}
        {couponError && <MessageBox variant="danger">{couponError}</MessageBox>}
      </div>
      {prices && <OrderTotals checkout {...prices} />}
      {!prices && !error && items.length > 0 && <p role="status">Updating total…</p>}
      {error && <MessageBox variant="danger">{error}{' '}
        <button className="list-link" onClick={() => setRetry(retry + 1)}>Retry</button>
      </MessageBox>}
      <button type="button" className="place-order-button" disabled={!items.length || loading || !prices}
        onClick={() => onSubmit(prices)}>
        {loading ? 'Placing Order...' : 'Place Order →'}
      </button>
    </>
  );
}
