import React, { useState } from 'react';
import Axios from 'axios';
import { authConfig, getErrorMessage } from '../utils/api';
import SaleClock from './SaleClock';

export default function FlashSales({ inventory, token, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const eligible = inventory.filter((p) => !p.flash && !p.sellerPaused &&
    (!p.publication || p.publication === 'Published'));
  const scheduled = inventory.filter((p) => p.flash);
  async function save(id, body) {
    setBusy(true);
    setError('');
    try {
      await Axios.put('/api/shopping/sales/' + id, body, authConfig(token));
      onSaved();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  function submit(event) {
    event.preventDefault();
    const { product, percent, start, end } = Object.fromEntries(new FormData(event.currentTarget));
    save(product, { percent: Number(percent), start: start ? new Date(start).toISOString() : null,
      end: new Date(end).toISOString() });
  }
  return (
    <section className="dashboard-card flash-sales-panel">
      <h2>Flash sales</h2>
      <p>Choose a larger discount than the regular offer. It applies to all variants until the sale ends.
        Times use your local time zone.</p>
      {eligible.length > 0 ? (
        <form onSubmit={submit}>
          <label>Product
            <select name="product" required>
              {eligible.map((item) => (
                <option key={item._id} value={item._id}>{item.name} ({item.discount || 0}% off)</option>
              ))}
            </select>
          </label>
          <label>Sale discount (%)<input type="number" name="percent" required min="1" max="100" /></label>
          <label>Starts (leave blank for now)<input type="datetime-local" name="start" /></label>
          <label>Ends<input required type="datetime-local" name="end" /></label>
          <button disabled={busy}>Schedule sale</button>
        </form>
      ) : <p>No other published products are available for a sale.</p>}
      {error && <p role="alert">{error}</p>}
      {scheduled.map(({ _id, name, flash }) => (
        <div className="biz-line" key={_id}>
          <div>
            <strong>{name} · {flash.percent}% off</strong>
            <p>{new Date(flash.start).toLocaleString()} – {new Date(flash.end).toLocaleString()}</p>
            <SaleClock sale={flash} />
          </div>
          <button disabled={busy} onClick={() => save(_id, { stop: true })}>
            {flash.active ? 'End sale' : 'Cancel sale'}
          </button>
        </div>
      ))}
    </section>
  );
}
