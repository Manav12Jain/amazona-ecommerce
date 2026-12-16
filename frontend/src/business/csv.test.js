import { columns, parseProducts } from './csv';

const header = '\uFEFF' + columns.join(',') + '\r\n';

test('product import preserves escaped quotes, commas, multiline descriptions and empty costs', () => {
  const [product] = parseProducts(header + '"Soft, blue",/p.jpg,Tops,Store,"New ""style""\r\nCotton",10,4,,');
  expect(product.name).toBe('Soft, blue');
  expect(product.description).toBe('New "style"\nCotton');
  expect(product.stock).toBe('4');
  expect(product.cost).toBe('');
});

test('product import rejects broken rows and missing headers', () => {
  expect(() => parseProducts(header + 'a,b,c')).toThrow(/row 2/);
  expect(() => parseProducts(header + '"a,b,c')).toThrow(/Unclosed/);
  expect(() => parseProducts('name,price\na,1')).toThrow(/template/);
  expect(() => parseProducts(header)).toThrow(/1 to 100/);
});
