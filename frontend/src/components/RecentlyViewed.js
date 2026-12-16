import React from 'react';
import { useLists } from './ShoppingLists';
import ProductShelf from './ProductShelf';

export default function RecentlyViewed() {
  const { recent, clearRecent } = useLists();
  return (
    <ProductShelf id="recently-viewed" title="Recently Viewed" products={recent}>
      <button type="button" className="list-link" onClick={clearRecent}>
        Clear history
      </button>
    </ProductShelf>
  );
}
