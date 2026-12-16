import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Price, Specifications, VariantPicker } from './components/ProductOptions';
import { cartItem, itemKey, productLink } from './utils/cartItem';
import { cartReducer } from './reducers/cartReducers';
import { CART_ADD_ITEM, CART_REMOVE_ITEM } from './constants/cartConstants';

const variants = [
  { _id: 'a', size: 'M', color: 'Blue', countInStock: 2, price: 40, originalPrice: 50 },
  { _id: 'b', size: 'L', color: 'Blue', countInStock: 1, price: 48, originalPrice: 60 },
  { _id: 'c', size: 'L', color: 'Grey', countInStock: 0, price: 48, originalPrice: 60 },
];
const product = { _id: 'shirt', name: 'Shirt', variants, discount: 20, price: 40 };

test('two sizes can be changed and removed independently', () => {
  const medium = cartItem(product, 1, 'a');
  const large = cartItem(product, 1, 'b');
  const add = (state, payload) => cartReducer(state, { type: CART_ADD_ITEM, payload });
  const cart = add(add(add({ cartItems: [] }, medium), large), cartItem(product, 2, 'a'));
  expect(cart.cartItems.map((row) => row.qty)).toEqual([2, 1]);
  const next = cartReducer(cart, { type: CART_REMOVE_ITEM, payload: itemKey(medium) });
  expect(next.cartItems).toEqual([large]);
  expect(large.price).toBe(48);
  expect(productLink(large)).toBe('/product/shirt?variant=b');
});

test('an unknown, missing or unavailable variant cannot be purchased', () => {
  expect(() => cartItem(product, 1)).toThrow();
  expect(() => cartItem(product, 1, 'gone')).toThrow();
  expect(() => cartItem(product, 1, 'c')).toThrow();
  expect(() => cartItem(product, 2, 'b')).toThrow();
});

test('storage buttons select the corresponding variant', () => {
  const rows = [{ storage: '64 GB' }, { storage: '128 GB' }];
  const select = vi.fn();
  render(<VariantPicker variants={rows} selected={rows[0]} onSelect={select} />);
  fireEvent.click(screen.getByText('128 GB'));
  expect(select).toHaveBeenCalledWith(rows[1]);
});

test('sale prices and specifications are optional', () => {
  const view = render(<><Price item={{ price: 50 }} /><Specifications /></>);
  expect(view.container.textContent).toBe('$50');
  view.rerender(<>
    <Price item={{ ...variants[0], discount: 20 }} />
    <Specifications rows={[{ name: 'Material', value: 'Cotton' }]} />
  </>);
  expect(screen.getByText('$50.00').tagName).toBe('DEL');
  expect(screen.getByText('20% off')).toBeTruthy();
  expect(screen.getByRole('cell').textContent).toBe('Cotton');
});
