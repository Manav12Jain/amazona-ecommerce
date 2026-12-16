import React, { useState } from 'react';
import { low, money } from './Inventory';
import { business } from './api';
import { getErrorMessage } from '../utils/api';

function RevenueChart({ daily }) {
  const max = Math.max(1, ...daily.map((d) => d.revenue));
  return (
    <div className="dashboard-card">
      <h2>Daily revenue</h2>
      {!daily.length ? <p>No paid orders in this period.</p> : (
        <div className="biz-chart" aria-label="Daily revenue in USD">
          {daily.slice().reverse().map(({ day, revenue }) => (
            <div key={day}>
              <time>{day}</time>
              <div><span style={{ width: (100 * revenue / max) + '%' }} /></div>
              <strong>{money(revenue)}</strong>
            </div>
          ))}
        </div>
      )}
      <p>Paid orders by payment date (UTC), after coupons and completed returns.
        Excludes cancellations, taxes, delivery and gift wrapping.</p>
    </div>
  );
}

export default function Analytics({ data, token, path, days, setDays, open }) {
  const [error, setError] = useState('');
  const { metrics, inventory } = data;
  const { orders, sold, delivered, returned, average, revenue, profit, daily, missing } = metrics;
  const rate = (n, total) => total ? Math.round(n / total * 100) + '%' : 'N/A';
  const count = inventory.filter(low).length;
  const cards = [
    ['Revenue', money(revenue)], ['Gross profit', money(profit)], ['Paid orders', orders],
    ['Average order', money(average)], ['Units sold', sold], ['Delivered', rate(delivered, orders)],
    ['Units returned', returned], ['Return rate', rate(returned, sold)], ['Low stock', count],
  ];
  async function download() {
    try {
      const csv = await business(token, path + '&csv=1');
      const link = document.createElement('a');
      link.download = 'sales.csv';
      link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }
  return (
    <>
      <div className="biz-line">
        <select aria-label="Sales period" value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="0">All time</option>
          {[30, 90, 365].map((n) => <option key={n} value={n}>Last {n} days</option>)}
        </select>
        <button onClick={download}>Download sales CSV</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="dashboard-summary">
        {cards.map(([label, value]) => (
          <div className="dashboard-card" key={label}>
            <p className="dashboard-card-label">{label.toUpperCase()}</p>
            <h2>{value}</h2>
            {label === 'Low stock' && <button onClick={() => open('Stock alerts')}>Review inventory</button>}
          </div>
        ))}
      </div>
      {missing > 0 && <p>Gross profit unavailable. Unit cost was missing for {missing} units at checkout.</p>}
      <RevenueChart daily={daily} />
    </>
  );
}
