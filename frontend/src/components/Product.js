import React from 'react';
import { Link } from 'react-router-dom';
import WishlistButton from './WishlistButton';
import { Price } from './ProductOptions';
import Rating from './Rating';
import { productLink } from '../utils/cartItem';

export default function Product({ product, size, availability }) {
  const matches = size ? product.variants?.filter((row) => row.size === size) || [] : [];
  const preferred = matches.filter((row) => availability === 'out'
    ? row.countInStock === 0 : row.countInStock > 0);
  const variant = (preferred.length ? preferred : matches).sort((a, b) => a.price - b.price)[0];
  const link = productLink({ product: product._id, variantId: variant?._id });

  return (
    <div className="product-card">

      <WishlistButton product={product} compact />
      {/* PRODUCT IMAGE */}
      <Link
        to={link}
        className="product-image-container"
      >
        <img
          className="product-image"
          src={product.image}
          alt={product.name}
        />
      </Link>

      {/* PRODUCT INFORMATION */}
      <div className="product-card-body">

        <Link to={link}>
          <h2 className="product-name">
            {product.name}
          </h2>
        </Link>

        <Rating
          rating={product.rating}
          numReviews={product.numReviews}
        />

        <div className="product-bottom">

          <div className="product-price">
            {product.variants?.some((row) => row.countInStock && row.price > product.price) && 'From '}
            <Price item={product} />
          </div>

          <Link
            className="product-seller"
            to={`/seller/${product.seller._id}`}
          >
            {product.seller.seller.name}
          </Link>

        </div>

        <Link
          to={link}
          className="view-product-button"
        >
          View Product
        </Link>

      </div>
    </div>
  );
}