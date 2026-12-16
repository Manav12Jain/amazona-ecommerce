import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import Axios from 'axios';
import { authConfig, getErrorMessage } from '../utils/api';
import MessageBox from '../components/MessageBox';

const path = '/api/orders/coupons';

export default function CouponScreen() {
  const token = useSelector((state) => state.userSignin.userInfo.token);
  const [coupons, setCoupons] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Axios.get(path, authConfig(token)).then(({ data }) => setCoupons(data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [token]);

  async function save(event, coupon) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    try {
      if (coupon) {
        const { data } = await Axios.put(path + '/' + coupon._id,
          { active: !coupon.active }, authConfig(token));
        setCoupons((rows) => rows.map((row) => row._id === data._id ? data : row));
      } else {
        const input = Object.fromEntries(new FormData(form));
        const { data } = await Axios.post(path, {
          ...input, value: Number(input.value), minimum: Number(input.minimum),
        }, authConfig(token));
        setCoupons((rows) => [data, ...rows]);
        form.reset();
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="checkout-page">
      <div className="checkout-header">
        <span className="section-label">ADMIN</span>
        <h1>Coupons</h1>
        <p>Apply one code per order before tax. Expiry dates use UTC.</p>
      </div>
      <div className="shipping-card">
        <form className="coupon-fields checkout-extra" onSubmit={save}>
          <label>Code<input required name="code" pattern="([a-zA-Z0-9_]|-){3,32}" placeholder="SAVE10" /></label>
          <label>Discount type<select name="type">
            <option value="percent">Percentage</option><option value="fixed">Fixed amount ($)</option>
          </select></label>
          <label>Discount<input required type="number" min="0.01" step="0.01" name="value" /></label>
          <label>Minimum order ($)<input type="number" name="minimum" min="0" step="0.01" placeholder="0" /></label>
          <label>Expires (optional)<input type="date" name="expires" /></label>
          <button disabled={busy} className="save-product-button">Create coupon</button>
        </form>
        {error && <MessageBox variant="danger">{error}</MessageBox>}
        {coupons.map((row) => (
          <div className="coupon-entry" key={row._id}>
            <strong>{row.code}</strong>
            <span>{row.type === 'percent' ? row.value + '%' : '$' + row.value} off · Min ${row.minimum.toFixed(2)}</span>
            {row.expiresAt && <span>Expires {row.expiresAt.slice(0, 10)}</span>}
            <button type="button" className="list-link" disabled={busy}
              onClick={(e) => save(e, row)}>{row.active ? 'Deactivate' : 'Activate'}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
