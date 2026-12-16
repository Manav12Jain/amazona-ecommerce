import React from 'react';
import { Link } from 'react-router-dom';
import { Price } from './ProductOptions';
import { productLink } from '../utils/cartItem';

export function StoreLink({ item, to, children, ...props }) {
  return <Link {...props} to={item ? productLink(item) : to}>{children}</Link>;
}

export default function ProductShelf({ id, title, products, children, link }) {
  if (!products?.length) return null;
  return (
    <section id={id} className="home-section recent-products" aria-label={title}>
      <div className="section-heading">
        <h2>{title}</h2>
        {children}
        {link && <Link className="list-link" to={link}>View all →</Link>}
      </div>
      <div className={id === 'recently-viewed' ? 'recent-strip' : 'discovery-strip'}>
        {products.map((item) => (
          <StoreLink key={item._id} item={item}>
            <img src={item.image} alt="" loading="lazy" />
            <strong>{item.name}</strong>
            <span><Price item={item} /></span>
          </StoreLink>
        ))}
      </div>
    </section>
  );
}
