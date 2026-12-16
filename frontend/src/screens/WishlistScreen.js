import React from 'react';
import { Link } from 'react-router-dom';
import LoadingBox from '../components/LoadingBox';
import SavedProducts from '../components/SavedProducts';
import { useLists } from '../components/ShoppingLists';
import { Heart } from '../components/WishlistButton';

export default function WishlistScreen() {
  const { wishlist, loading } = useLists();
  return (
    <div className="cart-page wishlist-page">
      <div className="cart-header">
        <div>
          <p className="section-label">YOUR SAVED PRODUCTS</p>
          <h1>Wishlist</h1>
        </div>
        <Link to="/" className="continue-shopping">← Continue Shopping</Link>
      </div>
      {loading ? <LoadingBox /> : wishlist.length ? (
        <SavedProducts list="wishlist" />
      ) : (
        <div className="empty-cart">
          <Heart />
          <h2>Your wishlist is empty</h2>
          <p>Tap the heart on a product to save it here.</p>
          <Link to="/" className="primary cart-shop-button">Start Shopping</Link>
        </div>
      )}
    </div>
  );
}
