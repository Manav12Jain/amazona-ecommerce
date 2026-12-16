import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { columns, parseProducts } from './csv';
import { business } from './api';
import { getErrorMessage } from '../utils/api';

export const money = (value) => value == null ? 'N/A' : '$' + value.toFixed(2);
export const low = (product) => product.countInStock <= 5 || product.variants?.some((v) => v.countInStock <= 5);

export function Inventory({ inventory, seller, mode }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(mode === 'Stock alerts' ? 'Low stock' : 'All listings');
  const rows = inventory.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()) &&
    (filter === 'All listings' || (filter === 'Low stock' && low(p)) ||
      (filter === 'Discounted' && p.discount > 0) || filter === (p.publication || 'Published')));
  return (
    <section className="dashboard-card">
      <div className="biz-line">
        <h2>Inventory &amp; discounts</h2>
        <Link to={seller ? '/productlist/seller' : '/productlist'}>Manage products →</Link>
      </div>
      <div className="biz-line">
        <input type="search" placeholder="Search products" aria-label="Search inventory"
          value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Inventory filter" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {['All listings', 'Low stock', 'Discounted', 'Draft', 'Pending', 'Published', 'Declined']
            .map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {!rows.length && <p>No matching products.</p>}
      {rows.map((product) => (
        <div className="biz-line" key={product._id}>
          <div>
            <strong>{product.name}</strong> · {product.publication || 'Published'}
            {product.sellerPaused && ' · Seller suspended'}
            {product.decision && <p>{product.decision}</p>}
            <p>{money(product.price)} · {product.discount || 0}% off · {product.countInStock} in stock</p>
            {low(product) && <strong className="stock-warning">Low stock</strong>}
            {product.variants?.filter((v) => v.countInStock <= 5).map((v) =>
              <p key={v._id}>{v.label} · {v.countInStock} left</p>)}
          </div>
          <Link to={'/product/' + product._id + '/edit'}>Edit stock &amp; discount</Link>
        </div>
      ))}
    </section>
  );
}

export function Upload({ token, open }) {
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  async function upload(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.products.files[0];
    setSaving(true);
    try {
      if (file.size > 60000) throw new Error('Choose a CSV file up to 60 KB.');
      const rows = parseProducts(await file.text());
      const { count } = await business(token, 'upload', 'post', { rows });
      form.reset();
      setStatus(count + ' drafts added. Review each listing before submitting.');
    } catch (error) {
      setStatus(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="dashboard-card">
      <h2>Bulk upload</h2>
      <p>Import up to 100 products as drafts. Use one row per product. Discount (%) and unit cost ($) may be blank.
        Add variants in the product editor.</p>
      <a download="products.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent(columns.join(',') + '\r\n')}>
        Download CSV template
      </a>
      <form onSubmit={upload}>
        <label>Products CSV · 60 KB maximum<input type="file" required name="products" accept=".csv" /></label>
        <button disabled={saving}>Upload drafts</button>
      </form>
      <p role="status">{status}</p>
      <button onClick={() => open('Inventory')}>View inventory</button>
    </section>
  );
}
