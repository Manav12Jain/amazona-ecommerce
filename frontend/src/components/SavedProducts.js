import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { addToCart } from '../actions/cartActions';
import { useLists } from './ShoppingLists';
import { itemKey, productLink } from '../utils/cartItem';
import { Price } from './ProductOptions';
import MessageBox from './MessageBox';

export default function SavedProducts({ list }) {
  const lists = useLists();
  const items = lists[list];
  const saved = list === 'saved';
  const { cartItems, error } = useSelector((state) => state.cart);
  const [moving, setMoving] = useState(null);
  const [failed, setFailed] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  async function moveToCart(item, qty) {
    setMoving(itemKey(item));
    const added = await dispatch(addToCart(item._id, qty, true, item.variantId));
    setFailed(!added);
    if (added && saved) await lists.change(list, item, true);
    setMoving(null);
    if (added && !saved) navigate('/cart');
  }

  if (!items.length) return null;
  return (
    <section className="saved-products" aria-label={saved ? 'Saved for Later' : 'Wishlist'}>
      {saved && <h2>Saved for Later ({items.length})</h2>}
      {!saved && failed && error && <MessageBox variant="danger">{error}</MessageBox>}
      {items.map((item) => {
        const inCart = cartItems.some((entry) => itemKey(entry) === itemKey(item));
        const qty = Math.min(item.qty, item.countInStock);
        const path = productLink(item);
        return (
          <div className="saved-product" key={itemKey(item)}>
            <Link to={path}>
              <img className="cart-product-image" src={item.image} alt={item.name} />
            </Link>
            <div className="cart-product-info">
              <Link to={path} className="cart-product-name">{item.name}</Link>
              {item.variantLabel && <small>{item.variantLabel}</small>}
              <strong><Price item={item} /></strong>
              {saved && qty > 0 && <span>Quantity {qty}</span>}
              {qty === 0 && <span className="stock-unavailable">Out of Stock</span>}
              <button className="delete-button" type="button"
                disabled={lists.disabled || Boolean(moving)}
                onClick={() => lists.change(list, item, true)}>
                Remove
              </button>
            </div>
            {item.hasVariants ? (
              <Link className="view-product-button" to={path}>Choose options</Link>
            ) : inCart ? (
              <Link to="/cart" className="continue-shopping">
                {saved ? 'In Cart' : 'View Cart'}
              </Link>
            ) : (
              <button type="button" className="add-cart-button"
                disabled={!qty || lists.disabled || Boolean(moving)}
                onClick={() => moveToCart(item, qty)}>
                {moving === itemKey(item) ? 'Adding…' : saved ? 'Move to Cart' : 'Add to Cart'}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
