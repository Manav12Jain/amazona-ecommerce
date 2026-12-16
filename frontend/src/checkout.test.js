import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import Axios from 'axios';
import CheckoutOptions from './components/CheckoutOptions';
import { cartItem } from './utils/cartItem';
import { mixedCart } from './utils/checkout';

vi.mock('axios');

test('mixed sellers share a cart and unavailable quantities are rejected', () => {
  const product = { _id: 'one', seller: { _id: 'shop' }, countInStock: 2, price: 20 };
  const item = cartItem(product, 2);
  expect(mixedCart([item])).toBe(false);
  expect(mixedCart([item, { seller: { _id: 'two' } }])).toBe(true);
  for (const qty of [0, -1, 1.5, 3]) expect(() => cartItem(product, qty)).toThrow();
});

test('an earlier quote cannot be submitted during a new calculation', async () => {
  const store = createStore(() => ({ userSignin: { userInfo: { token: 'test' } } }));
  const prices = { itemsPrice: 20, shippingPrice: 10, taxPrice: 3, totalPrice: 33 };
  let finish;
  Axios.post.mockResolvedValueOnce({ data: prices })
    .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const submit = vi.fn();
  render(<Provider store={store}><CheckoutOptions items={[{}]} onSubmit={submit} /></Provider>);
  await screen.findByText('$33.00');
  fireEvent.click(screen.getByRole('checkbox'));
  const button = screen.getByRole('button', { name: /Place Order/ });
  expect(button.disabled).toBe(true);
  fireEvent.click(button);
  expect(submit).not.toHaveBeenCalled();
  finish({ data: { ...prices, giftPrice: 5, totalPrice: 38 } });
  await screen.findByText('$38.00');
  fireEvent.click(button);
  expect(submit.mock.calls[0][0].totalPrice).toBe(38);
});
