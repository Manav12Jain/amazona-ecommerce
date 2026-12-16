import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Axios from 'axios';
import { createOrder } from './actions/orderActions';
import { CART_EMPTY } from './constants/cartConstants';
import { ShoppingLists, useLists } from './components/ShoppingLists';
import RecentlyViewed from './components/RecentlyViewed';
import WishlistButton from './components/WishlistButton';
import { cartOnSignIn, readCart, rememberGuestCart, saveCart } from './utils/storage';

vi.mock('axios');

const user = { _id: 'customer', token: 'test' };
const item = { _id: 'one', name: 'Shirt', price: 10, countInStock: 3 };
const cart = [{ product: 'two', qty: 2 }];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
});

test('guest wishlist survives reload and can be removed', () => {
  const view = (
    <ShoppingLists>
      <WishlistButton product={item} />
    </ShoppingLists>
  );
  const first = render(view);
  fireEvent.click(screen.getByRole('button', { pressed: false }));
  first.unmount();
  render(view);
  fireEvent.click(screen.getByRole('button', { pressed: true }));
  expect(screen.getByRole('button', { pressed: false })).toBeTruthy();
});

function ListControls() {
  const { remember, change, disabled, saved } = useLists();
  return (
    <>
      <button onClick={() => remember(item)}>View</button>
      <button disabled={disabled} onClick={() => change('saved', { ...item, qty: 2 })}>
        Save
      </button>
      <span>Saved quantity {saved[0]?.qty || 0}</span>
      <RecentlyViewed />
    </>
  );
}

test('recent products are unique and clearable', () => {
  render(<MemoryRouter><ShoppingLists><ListControls /></ShoppingLists></MemoryRouter>);
  fireEvent.click(screen.getByText('View'));
  fireEvent.click(screen.getByText('View'));
  expect(screen.getAllByRole('link')).toHaveLength(1);
  fireEvent.click(screen.getByText('Clear history'));
  expect(screen.queryByRole('link')).toBeNull();
});

test('a failed save leaves the saved list unchanged', async () => {
  Axios.get.mockResolvedValueOnce({ data: { wishlist: [], saved: [] } });
  Axios.put.mockRejectedValueOnce(new Error('Unable to save'));
  render(<ShoppingLists user={user}><ListControls /></ShoppingLists>);
  const button = screen.getByText('Save');
  await waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.click(button);
  await screen.findByRole('alert');
  expect(screen.getByText('Saved quantity 0')).toBeTruthy();
});

test('sign-in carries a guest selection into an empty cart and protects an existing cart', () => {
  rememberGuestCart(cart);
  expect(cartOnSignIn(user)).toEqual(cart);
  rememberGuestCart([{ product: 'three', qty: 1 }]);
  expect(cartOnSignIn(user)).toEqual(cart);
});

test.each([true, false])('successful order with preserveCart=%s', async (preserveCart) => {
  saveCart(user, cart);
  const dispatch = vi.fn();
  Axios.post.mockResolvedValueOnce({ data: { order: { _id: 'order' } } });
  const order = { orderItems: [{ product: item._id, qty: 1 }] };
  await createOrder(order, { preserveCart })(dispatch, () => ({ userSignin: { userInfo: user } }));
  expect(readCart(user)).toEqual(preserveCart ? cart : []);
  expect(dispatch.mock.calls.some(([action]) => action.type === CART_EMPTY)).toBe(!preserveCart);
});
