import { resultsPath, searchHistory } from './utils/discovery';
import { productListReducer } from './reducers/productReducers';
import {
  PRODUCT_LIST_REQUEST, PRODUCT_LIST_SUCCESS, PRODUCT_LIST_FAIL,
} from './constants/productConstants';

test('recent searches keep the last eight terms, ignoring case and surrounding spaces', () => {
  const history = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  expect(searchHistory(history, '  b ')).toEqual(['b', 'A', 'C', 'D', 'E', 'F', 'G', 'H']);
  expect(searchHistory(history, 'I')).toEqual(['I', 'A', 'B', 'C', 'D', 'E', 'F', 'G']);
  expect(searchHistory(history, ' ')).toEqual(history);
});

test('filter changes reset the page and pagination keeps filters and encoded values', () => {
  const criteria = {
    name: 'red & blue', category: 'T shirts', order: 'highest', page: 3,
    min: 10, max: 100, rating: 2, size: 'M', brand: 'A&B', availability: 'in',
  };
  expect(resultsPath(criteria, { size: 'L' })).toBe(
    '/search/category/T%20shirts/name/red%20%26%20blue/min/10/max/100/rating/2/order/highest/pageNumber/1?brand=A%26B&size=L&availability=in'
  );
  expect(resultsPath(criteria, { page: 2 })).toContain('/pageNumber/2?brand=A%26B&size=M&availability=in');
});

test('a slower response cannot overwrite the most recent filters', () => {
  const loading = productListReducer(undefined, { type: PRODUCT_LIST_REQUEST, requestId: 2 });
  const payload = { products: ['latest'], count: 1, pages: 1, page: 1 };
  const loaded = productListReducer(loading, { type: PRODUCT_LIST_SUCCESS, requestId: 2, payload });
  expect(loaded.products).toEqual(['latest']);
  expect(productListReducer(loaded, { type: PRODUCT_LIST_SUCCESS, requestId: 1, payload: {} })).toBe(loaded);
  expect(productListReducer(loaded, { type: PRODUCT_LIST_FAIL, requestId: 1 })).toBe(loaded);
});
