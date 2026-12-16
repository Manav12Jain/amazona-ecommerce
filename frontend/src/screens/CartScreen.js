import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { addToCart, removeFromCart } from '../actions/cartActions';
import { cartLink, itemKey, productLink } from '../utils/cartItem';
import { Price } from '../components/ProductOptions';
import { mixedCart } from '../utils/checkout';
import SavedProducts from '../components/SavedProducts';
import { useLists } from '../components/ShoppingLists';
import MessageBox from '../components/MessageBox';

export default function CartScreen() {
  const navigate = useNavigate();
  const { id: productId } = useParams();
  const userId = useSelector((state) => state.userSignin.userInfo?._id);

  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const qtyInUrl = params.get('qty');
  const variantId = params.get('variant') || undefined;
  const linkedItem = itemKey({ product: productId, variantId });
  const qty = qtyInUrl ? Number(qtyInUrl) : 1;

  const cart = useSelector((state) => state.cart);
  const { cartItems, error } = cart;

  const dispatch = useDispatch();
  const lists = useLists();

  const saveForLater = async (item) => {
    if (await lists.change('saved', item)) removeFromCartHandler(item);
  };

  useEffect(() => {
    if (!productId) return;
    dispatch(addToCart(productId, qty, false, variantId));
    // Signed-in carts reload from storage, so consume the add link only once.
    if (userId) navigate('/cart', { replace: true });
  }, [dispatch, navigate, productId, qty, userId, variantId]);

  const changeQuantity = (item, quantity) => {
    if (itemKey(item) === linkedItem) {
      // Guest carts rely on the link to restore this item on refresh.
      navigate(cartLink(item, quantity), { replace: true });
    } else {
      dispatch(addToCart(item.product, quantity, false, item.variantId));
    }
  };

  const removeFromCartHandler = (item) => {
    dispatch(removeFromCart(itemKey(item)));
    if (itemKey(item) === linkedItem) navigate('/cart', { replace: true });
  };

  const checkoutHandler = () => {
    navigate('/signin?redirect=/shipping');
  };

  const totalItems = cartItems.reduce((a, c) => a + c.qty, 0);

  const subtotal = cartItems.reduce(
    (a, c) => a + c.price * c.qty,
    0
  );

  return (
    <div className="cart-page">
      <div className="cart-header">
        <div>
          <p className="section-label">YOUR SHOPPING BAG</p>
          <h1>Shopping Cart</h1>
        </div>
        <Link to="/" className="continue-shopping">
          ← Continue Shopping
        </Link>
      </div>
      {error && (
        <MessageBox variant="danger">{error}</MessageBox>
      )}
      {cartItems.length === 0 ? (
        /* Empty Cart */
        <div className={lists.saved.length ? 'empty-cart has-saved-items' : 'empty-cart'}>
          <div className="empty-cart-icon">🛒</div>
          <h2>Your cart is empty</h2>
          <p>Looks like you haven't added anything to your cart yet.</p>
          <Link to="/" className="primary cart-shop-button">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items-section">
            <div className="cart-items-header">
              <span>{totalItems} {totalItems === 1 ? 'ITEM' : 'ITEMS'}</span>
            </div>

            <div className="cart-items">
              {cartItems.map((item) => (
                <div className="cart-item" key={itemKey(item)}>
                  <Link to={productLink(item)}>
                    <img
                      src={item.image}
                      alt={item.name}
                      className="cart-product-image"
                    />
                  </Link>
                  <div className="cart-product-info">
                    <Link
                      to={productLink(item)}
                      className="cart-product-name"
                    >
                      {item.name}
                    </Link>
                    {item.variantLabel && <small>{item.variantLabel}</small>}
                    {mixedCart(cartItems) && <small>Sold by {item.seller?.seller?.name}</small>}
                    <p className="cart-stock">✓ In Stock</p>
                    <div className="cart-actions">
                      <button
                        type="button"
                        className="delete-button"
                        onClick={() => removeFromCartHandler(item)}
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        className="list-link"
                        disabled={lists.disabled}
                        onClick={() => saveForLater(item)}
                      >
                        Save for Later
                      </button>
                    </div>
                  </div>
                  <div className="cart-quantity">
                    <label>Quantity</label>
                    <select
                      value={item.qty}
                      onChange={(e) =>
                        changeQuantity(item, Number(e.target.value))
                      }
                    >
                      {[...Array(item.countInStock).keys()].map(
                        (x) => (
                          <option
                            key={x + 1}
                            value={x + 1}
                          >
                            {x + 1}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div className="cart-item-price"><Price item={item} /></div>
                </div>
              ))}
            </div>
          </div>

          <div className="cart-summary">
            <div className="summary-header">
              <h2>Order Summary</h2>
            </div>

            <div className="summary-row">
              <span>Items</span>
              <span>{totalItems}</span>
            </div>

            <div className="summary-row">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>

            <div className="summary-row">
              <span>Shipping</span>
              <span className="free-shipping">FREE</span>
            </div>

            <div className="summary-divider"></div>

            <div className="summary-total">
              <span>Total</span>
              <strong>${subtotal.toFixed(2)}</strong>
            </div>
            <button
              type="button"
              onClick={checkoutHandler}
              className="primary checkout-button"
              disabled={cartItems.length === 0}
            >
              Proceed to Checkout →
            </button>

            <div className="secure-checkout">🔒 Secure checkout</div>
          </div>
        </div>
      )}
      <SavedProducts list="saved" />
    </div>
  );
}
