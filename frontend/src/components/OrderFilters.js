import React, { useState } from 'react';
import { matchesOrder, requestTitle, stages } from '../utils/orders';

const empty = { query: '', stage: '', days: '', payment: '' };

export function useOrderFilters(orders = []) {
  const [filters, setFilters] = useState(empty);
  const visible = orders.filter((order) => matchesOrder(order, filters));
  const bind = (key) => ({
    value: filters[key],
    onChange: (event) => setFilters({ ...filters, [key]: event.target.value }),
  });
  const controls = orders.length > 0 && (
    <div className="order-filters checkout-extra">
      <input type="search" placeholder="Search by order ID, product or seller" aria-label="Search orders" {...bind('query')} />
      <select aria-label="Order status" {...bind('stage')}>
        <option value="">All orders</option>
        {stages.concat('Cancelled', 'Needs review').map((label) => <option key={label}>{label}</option>)}
        <option value="Return">Returns</option>
        <option value="Replacement">Replacements</option>
      </select>
      <select aria-label="Payment status" {...bind('payment')}>
        <option value="">All payments</option>
        <option>Paid</option><option>Unpaid</option><option>Refunds</option>
      </select>
      <select aria-label="Order date" {...bind('days')}>
        <option value="">Any date</option>
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="365">Last year</option>
      </select>
      <button type="button" className="list-link" onClick={() => setFilters(empty)}>Clear filters</button>
      {!visible.length && <p role="status">No orders match your filters.</p>}
    </div>
  );
  return { visible, controls };
}

export function RequestLabel({ order }) {
  const requests = order.requests || [];
  const row = requests.find((entry) => ['Requested', 'Received', 'Approved'].includes(entry.status))
    || requests[requests.length - 1];
  if (!row) return null;
  return <small className="request-label">{requestTitle(row)}</small>;
}
