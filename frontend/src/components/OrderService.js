import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Axios from 'axios';
import { detailsOrder } from '../actions/orderActions';
import { authConfig, getErrorMessage } from '../utils/api';
import { availableQty, orderStatus, requestTitle, stages } from '../utils/orders';
import { cash } from '../utils/checkout';
import MessageBox from './MessageBox';

export function useOrderService(order) {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.userSignin.userInfo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const act = async (operation, fields = {}, confirm) => {
    if (busy || (confirm && !window.confirm(confirm))) return;
    setBusy(true);
    setError('');
    try {
      await Axios.put('/api/orders/' + order._id + '/actions', { operation, ...fields }, authConfig(user.token));
      await dispatch(detailsOrder(order._id));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return { act, busy, error, order, admin: user?.isAdmin, owner: user?._id === order?.user };
}

function Refund({ service, row }) {
  const { order, act, admin } = service;
  const refund = (row || order).refund;
  if (!refund || order.sellerView) return null;
  const manual = order.paymentMethod === cash;
  const checking = refund.status === 'Processing';
  const amount = '$' + refund.amount.toFixed(2);
  const prompt = manual ? 'Confirm you have returned ' + amount + ' to the buyer in cash.'
    : 'Refund ' + amount + ' to the original ' + order.paymentMethod + ' payment?';
  return (
    <div className="refund-details">
      <strong>{row?.status === 'Refunded' ? amount : refund.status + ' · ' + amount}</strong>
      {refund.completedAt && <span>{new Date(refund.completedAt).toLocaleDateString()}</span>}
      {admin && refund.status !== 'Refunded' && (
        <button type="button" className="list-link" onClick={() => act('refund', {
          requestId: row?._id, cashReturned: manual, retry: refund.status === 'Failed',
        }, checking ? '' : prompt)}>
          {checking ? 'Check refund status' : manual ? 'Confirm cash returned' :
            refund.status === 'Failed' ? 'Retry refund' : 'Issue refund'}
        </button>
      )}
    </div>
  );
}

export function Fulfillment({ service }) {
  const { order, act, busy, admin, owner, error } = service;
  const index = stages.indexOf(orderStatus(order));
  const progress = admin && index >= 0 && index < 4 && (order.isPaid || order.paymentMethod === cash);
  const cancel = (admin || owner) && index >= 0 && index < 3;
  if (!cancel && !progress && !order.refund) return null;
  return (
    <fieldset className="order-tools" disabled={busy}>
      {progress && <button type="button" className="save-product-button"
        onClick={() => act('advance', { stage: stages[index + 1] })}>
        Mark as {stages[index + 1]}
      </button>}
      {cancel && <button className="list-link cancel-order" type="button"
        onClick={() => act('cancel', {}, 'Cancel this entire order? This cannot be undone.')}>
        Cancel order
      </button>}
      <Refund service={service} />
      {error && <MessageBox variant="danger">{error}</MessageBox>}
    </fieldset>
  );
}

function RequestForm({ service, items }) {
  const { order, act } = service;
  const [id, setId] = useState(items[0]._id);
  const item = items.find((row) => row._id === id);
  const submit = (event) => {
    event.preventDefault();
    const { kind, qty, reason } = Object.fromEntries(new FormData(event.currentTarget));
    act('request', { kind, itemId: id, qty: Number(qty), reason });
  };
  return (
    <details className="order-request">
      <summary>Return or replace items</summary>
      <form className="checkout-extra" onSubmit={submit}>
        <label>Item
          <select value={id} name="item" onChange={(e) => setId(e.target.value)}>
            {items.map((row) => <option key={row._id} value={row._id}>
              {[row.name, row.variantLabel].filter(Boolean).join(' · ')}
            </option>)}
          </select>
        </label>
        <div className="shipping-row">
          <label>Request
            <select name="kind"><option>Return</option><option>Replacement</option></select>
          </label>
          <label>Quantity
            <input key={id} name="qty" type="number" required min="1" max={availableQty(order, item)} defaultValue="1" />
          </label>
        </div>
        <label>Reason
          <textarea name="reason" required maxLength="500" placeholder="Tell us what happened" />
        </label>
        <small>Approved returns cover the discounted item price and tax. Shipping and gift wrapping are excluded.</small>
        <button className="save-product-button">Submit request</button>
      </form>
    </details>
  );
}

function Review({ service, row }) {
  const [note, setNote] = useState('');
  const [restock, setRestock] = useState(false);
  const { act } = service;
  const requestId = row._id;
  if (row.status === 'Requested') return (
    <>
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength="500"
        aria-label="Review note" placeholder="Note to buyer (required to decline)" />
      <div className="address-actions">
        <button className="list-link" onClick={() => act('approve', { requestId, note })}>Approve</button>
        <button className="list-link" onClick={() => act('decline', { requestId, note })}>Decline</button>
      </div>
    </>
  );
  if (row.status === 'Approved') return (
    <>
      <label className="gift-option">
        <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
        Restock inspected items
      </label>
      <button className="list-link" onClick={() => act('receive', { requestId, restock },
        'Confirm the returned items have arrived?')}>Mark received</button>
    </>
  );
  if (row.kind === 'Replacement' && row.status === 'Received') return (
    <>
      <input value={note} maxLength="500" onChange={(e) => setNote(e.target.value)}
        aria-label="Replacement tracking" placeholder="Carrier and tracking number (optional)" />
      <button className="list-link" onClick={() => act('dispatch', { requestId, tracking: note },
        'Ship this replacement and deduct stock?')}>Ship replacement</button>
    </>
  );
  if (row.status === 'Replacement shipped') return (
    <button className="list-link" onClick={() => act('complete', { requestId })}>Mark replacement delivered</button>
  );
  return null;
}

export function OrderRequests({ service }) {
  const { order, owner, admin, busy, error } = service;
  const rows = order.requests || [];
  const eligible = order.orderItems.filter((item) => availableQty(order, item) > 0);
  if (!order.isDelivered || (!rows.length && !owner)) return null;
  return (
    <fieldset className="order-tools order-requests" disabled={busy}>
      {owner && eligible.length > 0 && <RequestForm service={service} items={eligible} />}
      {rows.map((row) => {
        const item = order.orderItems.find((line) => line._id === row.item);
        return (
          <div key={row._id} className="service-row checkout-extra">
            <strong>{requestTitle(row)}</strong>
            <span>{row.qty} × {item?.name} {item?.variantLabel}</span>
            {row.reason && <span>{row.reason}</span>}
            {row.note && <span>Store response · {row.note}</span>}
            {row.tracking && <span>Tracking · {row.tracking}</span>}
            {(admin || (order.sellerView && !owner)) && <Review service={service} row={row} />}
            <Refund service={service} row={row} />
          </div>
        );
      })}
      {error && <MessageBox variant="danger">{error}</MessageBox>}
    </fieldset>
  );
}
