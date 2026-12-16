import React from 'react';
import { Link } from 'react-router-dom';
import { categoryPath } from '../utils/discovery';
import useCatalogData from '../utils/useCatalogData';
import { useLists } from './ShoppingLists';
import { PurchasePicks } from './AccountOffers';
import ProductShelf from './ProductShelf';

export function HomeCollections({ collections }) {
  const { recent, wishlist } = useLists();
  const ids = [...new Set([...recent, ...wishlist].map((item) => item._id))].slice(0, 24);
  const { data: picks } = useCatalogData(ids.length ? 'recommendations?ids=' + ids.join(',') : null);
  const { categories, arrivals, deals, best } = collections;
  return (
    <>
      {categories?.length > 0 && (
        <section id="shop-categories" className="home-section" aria-label="Shop by Category">
          <div className="section-heading"><h2>Shop by Category</h2></div>
          <div className="category-tiles">
            {categories.map(({ _id, image }) => (
              <Link key={_id} to={categoryPath(_id)}>
                <img src={image} loading="lazy" alt="" />
                <strong>{_id}</strong>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <ProductShelf id="flash-sales" title="Flash sales" products={collections.flashSales} />
      <ProductShelf id="todays-deals" title="Today's Deals" products={deals}
        link="/search/name/all?discount=1&availability=in" />
      <ProductShelf id="recommended" title="Recommended for You" products={picks} />
      <PurchasePicks />
      <ProductShelf id="best-sellers" title="Best Sellers" products={best} />
      <ProductShelf id="new-arrivals" title="New Arrivals" products={arrivals}
        link="/search/name/all?availability=in" />
    </>
  );
}

export function RelatedProducts({ productId }) {
  const { data } = useCatalogData(productId + '/related');
  return (
    <div className="related-products">
      <ProductShelf id="bought-together" title="Frequently Bought Together" products={data?.together} />
      <ProductShelf id="similar-products" title="Similar Products" products={data?.similar} />
    </div>
  );
}
