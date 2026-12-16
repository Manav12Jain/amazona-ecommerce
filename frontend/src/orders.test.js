import Axios from 'axios';
import { reorder } from './components/BuyAgain';
import { matchesOrder, orderStatus, availableQty } from './utils/orders';

vi.mock('axios');

const item = { _id: 'item', product: 'p', name: 'Tee', variantId: 'v', variantLabel: 'Blue', qty: 2 };
const order = {
  _id: 'abc123', createdAt: new Date().toISOString(), orderItems: [item], isPaid: true,
  progress: [{ stage: 'Shipped' }],
};
const filters = { query: '', stage: '', days: '', payment: '' };

test('order filters combine ID, variant, stage, payment and date', () => {
  expect(matchesOrder(order, { ...filters, query: '#123', stage: 'Shipped', payment: 'Paid', days: '30' })).toBe(true);
  expect(matchesOrder(order, { ...filters, query: 'blue' })).toBe(true);
  expect(matchesOrder(order, { ...filters, stage: 'Delivered' })).toBe(false);
  expect(matchesOrder(order, { ...filters, payment: 'Unpaid' })).toBe(false);
  expect(matchesOrder({ ...order, createdAt: '2020-01-01' }, { ...filters, days: '90' })).toBe(false);
  expect(orderStatus({ isDelivered: true })).toBe('Delivered');
});

test('open requests are searchable and reserve their quantities', () => {
  const withRequest = { ...order, requests: [{ item: 'item', status: 'Requested', kind: 'Return', qty: 1 }] };
  expect(matchesOrder(withRequest, { ...filters, stage: 'Needs review' })).toBe(true);
  expect(availableQty(withRequest, item)).toBe(1);
});

const product = { _id: 'p', seller: { _id: 'shop' }, variants: [{ _id: 'v', price: 24, countInStock: 3 }] };
const getState = () => ({
  userSignin: { userInfo: { _id: 'buyer' } },
  cart: { cartItems: [{ ...item, qty: 1, price: 20 }, { product: 'other', qty: 1 }] },
});

test('Buy Again keeps the current cart and uses the current variant price', async () => {
  Axios.get.mockResolvedValueOnce({ data: product });
  const dispatch = vi.fn();
  await reorder([item])(dispatch, getState);
  const lines = dispatch.mock.calls[0][0].payload;
  expect(lines[0]).toMatchObject({ product: 'p', variantId: 'v', price: 24, qty: 3 });
  expect(lines[1]).toEqual({ product: 'other', qty: 1 });
});

test('Buy Again does not partially update the cart when an option is unavailable', async () => {
  Axios.get.mockResolvedValueOnce({ data: product });
  const dispatch = vi.fn();
  await expect(reorder([item, { ...item, variantId: 'gone' }])(dispatch, getState)).rejects.toThrow();
  expect(dispatch).not.toHaveBeenCalled();
});
