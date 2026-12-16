import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from './Inventory';

export function Requests({ rows, seller }) {
  return (
    <section className="dashboard-card">
      <h2>{seller ? 'Returns & replacements' : 'Returns & refunds'}</h2>
      {!rows.length && <p>No requests yet.</p>}
      {rows.map(({ id, kind, name, status, qty, amount }, i) => (
        <div className="biz-line" key={id + i}>
          <div>
            <strong>{kind} · {status}</strong>
            <p>{name ? qty + ' × ' + name : 'Order ' + id}{amount != null && ' · ' + money(amount)}</p>
          </div>
          <Link to={'/order/' + id}>Manage order →</Link>
        </div>
      ))}
    </section>
  );
}

function Decision({ item, kind, save }) {
  const path = 'approve/' + kind + '/' + item._id;
  function decide(approve) {
    const note = approve ? '' : window.prompt('Reason for declining');
    if (note !== null) save(path, 'put', { approve, note, version: item.__v });
  }
  return (
    <div className="biz-line">
      {kind === 'seller' ? (
        <div>
          <strong>{item.application.name}</strong>
          <p>{item.name} · {item.email}</p>
          <p>{item.application.description}</p>
        </div>
      ) : (
        <div>
          <strong>{item.name}</strong> · {money(item.price)}
          <p>{item.seller?.seller?.name || item.seller?.name} · {item.category} · {item.brand}</p>
          <p>{item.description}</p>
          <Link to={'/product/' + item._id + '/edit'}>Review listing &amp; images</Link>
        </div>
      )}
      {item.suspended || item.sellerPaused ? <span>Account suspended</span> : (
        <div className="biz-group">
          <button onClick={() => decide(true)}>Approve</button>
          <button onClick={() => decide(false)}>Decline</button>
        </div>
      )}
    </div>
  );
}

export function Approvals({ data, save }) {
  return ['seller', 'product'].map((kind) => (
    <section className="dashboard-card" key={kind}>
      <h2>{kind === 'seller' ? 'Seller applications' : 'Product submissions'}</h2>
      {!data[kind + 's'].length && <p>Nothing awaiting approval.</p>}
      {data[kind + 's'].map((item) => <Decision key={item._id} item={item} kind={kind} save={save} />)}
    </section>
  ));
}

export function Categories({ data, save }) {
  function rename(previous) {
    const name = window.prompt('Rename category for all its products', previous);
    if (name) save('categories', 'post', { name, previous });
  }
  return (
    <section className="dashboard-card">
      <h2>Categories</h2>
      <p>New categories appear in the product editor. Shoppers see categories with published products.</p>
      <form onSubmit={(e) => {
        e.preventDefault();
        save('categories', 'post', { name: e.currentTarget.category.value });
      }}>
        <label>New category<input required name="category" maxLength="100" /></label>
        <button>Add category</button>
      </form>
      {data.map((previous) => (
        <div className="biz-line" key={previous}>
          <strong>{previous}</strong>
          <div className="biz-group">
            <button onClick={() => rename(previous)}>Rename</button>
            <button onClick={() => {
              if (window.confirm('Remove ' + previous + '?')) save('categories', 'post', { previous, remove: true });
            }}>Remove</button>
          </div>
        </div>
      ))}
    </section>
  );
}

export function Reviews({ data, save }) {
  return (
    <section className="dashboard-card">
      <h2>Review moderation</h2>
      {!data.length && <p>No product reviews yet.</p>}
      {data.map((row) => (
        <div className="biz-line" key={row._id}>
          <div>
            <strong>{row.title} · {row.rating}/5</strong>
            <p>{row.name} · {row.comment}</p>
          </div>
          <button onClick={() => save('reviews/' + row.product + '/' + row._id, 'put', { hidden: !row.hidden })}>
            {row.hidden ? 'Restore review' : 'Hide review'}
          </button>
        </div>
      ))}
    </section>
  );
}

const fields = [
  ['label', 'Label', 30], ['title', 'Heading', 26], ['accent', 'Highlighted words', 26],
  ['text', 'Description', 100], ['action', 'Button text', 24], ['target', 'Store path or section', 500],
];

export function Banners({ data, save }) {
  const [edit, setEdit] = useState({});
  return (
    <section className="dashboard-card">
      <h2>Homepage banners</h2>
      <p>Active banners appear first in the existing promotion carousel.</p>
      <form key={edit._id || 'new'} onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        save('banners', 'post', { ...edit, ...Object.fromEntries(new FormData(form)), active: form.active.checked });
      }}>
        {fields.map(([name, label, length]) => (
          <label key={name}>{label}
            <input name={name} required maxLength={length} defaultValue={edit[name]}
              placeholder={name === 'target' ? '#featured-products' : ''} />
          </label>
        ))}
        <label><input type="checkbox" name="active" defaultChecked={edit.active} /> Active</label>
        <button>{edit._id ? 'Save banner' : 'Create banner'}</button>
        {edit._id && <button type="button" onClick={() => setEdit({})}>Cancel</button>}
      </form>
      {data.map((banner) => (
        <div className="biz-line" key={banner._id}>
          <strong>{banner.label} · {banner.active ? 'Active' : 'Inactive'}</strong>
          <div className="biz-group">
            <button onClick={() => setEdit(banner)}>Edit</button>
            <button onClick={() => save('banners', 'post', { ...banner, active: !banner.active })}>
              {banner.active ? 'Deactivate' : 'Activate'}
            </button>
            <button onClick={() => {
              if (window.confirm('Delete this banner?')) save('banners/' + banner._id, 'delete');
            }}>Delete</button>
          </div>
        </div>
      ))}
    </section>
  );
}
