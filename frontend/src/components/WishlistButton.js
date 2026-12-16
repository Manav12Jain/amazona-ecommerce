import React from 'react';
import { useLists } from './ShoppingLists';

export function Heart({ filled }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8"
      strokeLinejoin="round">
      <path d="M12 21 3.7 12.8C-2 6.7 6.6-.9 12 5.7 17.4-.9 26 6.7 20.3 12.8Z" />
    </svg>
  );
}

export default function WishlistButton({ product, compact }) {
  const { wishlist, change, disabled } = useLists();
  const saved = wishlist.some((item) => item._id === product._id);
  const label = saved ? 'Remove from Wishlist' : 'Add to Wishlist';
  return (
    <button
      type="button"
      className={compact ? 'wishlist-heart' : 'wishlist-action'}
      aria-label={label + ' · ' + product.name}
      aria-pressed={saved}
      title={label}
      disabled={disabled}
      onClick={() => change('wishlist', product, saved)}
    >
      <Heart filled={saved} />
      {!compact && (saved ? 'In Wishlist' : label)}
    </button>
  );
}
