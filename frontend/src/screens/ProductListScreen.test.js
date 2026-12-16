import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import ProductListScreen from './ProductListScreen';

vi.mock('../actions/productActions', () => ({
  listProducts: () => ({ type: 'TEST_LIST_PRODUCTS' }),
}));

test.each([
  ['/productlist/seller', false],
  ['/productlist/seller', true],
  ['/productlist', true],
])('product actions on %s respect admin access (%s)', (path, isAdmin) => {
  const product = { _id: '12345678', name: 'Shirt', price: 20, countInStock: 10 };
  const state = {
    userSignin: { userInfo: { _id: 'shop', isSeller: true, isAdmin } },
    productList: { products: [product], page: 1, pages: 1 },
    productCreate: {},
    productDelete: {},
  };
  render(
    <Provider store={createStore(() => state)}>
      <MemoryRouter initialEntries={[path]}><ProductListScreen /></MemoryRouter>
    </Provider>
  );
  expect(screen.getByRole('button', { name: 'Create Product' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
  expect(Boolean(screen.queryByRole('button', { name: 'Delete' }))).toBe(isAdmin);
});
