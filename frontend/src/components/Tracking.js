import React from 'react';
import { orderStatus, stages } from '../utils/orders';

export default function Tracking({ order }) {
  const current = orderStatus(order);
  const step = stages.indexOf(current);
  const times = new Map((order.progress || []).map((row) => [row.stage, row.at]));
  times.set(stages[0], order.createdAt);
  if (order.deliveredAt) times.set('Delivered', order.deliveredAt);
  if (order.cancelledAt) times.set('Cancelled', order.cancelledAt);
  const labels = order.cancelledAt ? [...stages.filter((s) => times.has(s)), current] : stages;
  return (
    <ol aria-label="Order tracking" className="tracking">
      {labels.map((label, index) => {
        const completed = step >= index || times.has(label);
        const date = times.get(label);
        return (
          <li key={label} className={completed ? 'reached' : ''} aria-current={current === label ? 'step' : undefined}>
            <span aria-hidden="true">{completed ? '✓' : index + 1}</span>
            <strong>{label}</strong>
            {date && <time dateTime={date} title={new Date(date).toLocaleString()}>
              {new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </time>}
          </li>
        );
      })}
    </ol>
  );
}
