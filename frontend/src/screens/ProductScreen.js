import { useSaleRefresh } from '../shopping/SaleClock';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { createReview, detailsProduct } from '../actions/productActions';
import LoadingBox from '../components/LoadingBox';
import MessageBox from '../components/MessageBox';
import { PriceWatch } from '../components/AccountOffers';
import WishlistButton from '../components/WishlistButton';
import { rememberGuestCart } from '../utils/storage';
import { useLists } from '../components/ShoppingLists';
import { RelatedProducts } from '../components/Discovery';
import ProductGallery from '../components/ProductGallery';
import { Price, VariantPicker, Specifications } from '../components/ProductOptions';
import { cartLink, offerFor } from '../utils/cartItem';
import Rating from '../components/Rating';
import { PRODUCT_REVIEW_CREATE_RESET } from '../constants/productConstants';

export default function ProductScreen() {
  const navigate = useNavigate();
  const saleRevision = useSaleRefresh();
  const dispatch = useDispatch();

  const { id: productId } = useParams();
  const { remember } = useLists();
  const cartItems = useSelector((state) => state.cart.cartItems);

  const { search } = useLocation();
  const [variantId, setVariantId] = useState(() => new URLSearchParams(search).get('variant'));
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setVariantId(new URLSearchParams(search).get('variant'));
    setQty(1);
  }, [productId, search]);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  useEffect(() => {
    setRating(0);
    setComment('');
  }, [productId]);

  const productDetails = useSelector((state) => state.productDetails);
  const { loading, error, product } = productDetails;

  const userSignin = useSelector((state) => state.userSignin);
  const { userInfo } = userSignin;

  const productReviewCreate = useSelector(
    (state) => state.productReviewCreate
  );

  const {
    loading: loadingReviewCreate,
    error: errorReviewCreate,
    success: successReviewCreate,
  } = productReviewCreate;

  useEffect(() => {
    if (successReviewCreate) {
      window.alert('Review Submitted Successfully');
      setRating(0);
      setComment('');
      dispatch({ type: PRODUCT_REVIEW_CREATE_RESET });
    }

    dispatch(detailsProduct(productId));
  }, [dispatch, productId, successReviewCreate, saleRevision]);

  useEffect(() => {
    if (product?._id === productId) remember(product);
  }, [product, productId, remember]);

  const variants = product?.variants || [];
  const selected = variants.find((row) => row._id === variantId)
    || variants.find((row) => row.price === product.price && row.countInStock > 0)
    || variants.find((row) => row.price === product.price);
  const offer = offerFor(product, selected);
  const chooseVariant = (row) => {
    if (row._id !== selected._id) {
      setVariantId(row._id);
      setQty(1);
    }
  };

  const buyNow = () => {
    if (!userInfo) rememberGuestCart(cartItems);
    const option = selected ? '.' + selected._id : '';
    const destination = `/shipping?buyNow=${productId}.${qty}${option}`;
    navigate(userInfo ? destination : '/signin?redirect=' + encodeURIComponent(destination));
  };

  const addToCartHandler = () => {
    navigate(cartLink({ product: productId, variantId: selected?._id }, qty));
  };

  const submitHandler = (e) => {
    e.preventDefault();

    if (comment && rating) {
      dispatch(
        createReview(productId, {
          rating,
          comment,
          name: userInfo.name,
        })
      );
    } else {
      alert('Please enter comment and rating');
    }
  };

  return (
    <div className="product-page">
      {loading ? (
        <LoadingBox />
      ) : error ? (
        <MessageBox variant="danger">{error}</MessageBox>
      ) : (
        <>
          <Link to="/" className="back-link">
            ← Back to Products
          </Link>

          <div className="product-detail-card">
            <ProductGallery key={selected?._id || product._id}
              product={product} selectedImage={offer.image} />

            <div className="product-info-section">
              <span className="product-category">
                {product.category || 'Featured Product'}
              </span>
              <h1 className="product-detail-title">{product.name}</h1>

              <div className="product-rating">
                <Rating
                  rating={product.rating}
                  numReviews={product.numReviews}
                />
              </div>

              <div className="product-price-large" aria-live="polite"><Price item={offer} /></div>
              <VariantPicker variants={variants} selected={selected} onSelect={chooseVariant} />

              <div className="product-description">
                <h3>About this product</h3>
                <p>{product.description}</p>
              </div>

              <Specifications rows={product.specifications} />
              <div className="product-meta">
                <div>
                  <span>Brand</span>
                  <strong>{product.brand}</strong>
                </div>
                <div>
                  <span>Category</span>
                  <strong>{product.category}</strong>
                </div>
                <div>
                  <span>Reviews</span>
                  <strong>{product.numReviews}</strong>
                </div>
              </div>
            </div>

            <div className="purchase-card">
              <div className="purchase-price">
                <span>Price</span>
                <strong>${offer.discount ? offer.price.toFixed(2) : offer.price}</strong>
              </div>

              <div className="stock-row">
                <span>Availability</span>
                {offer.countInStock > 0 ? (
                  <span className="stock-available">● In Stock</span>
                ) : (
                  <span className="stock-unavailable">● Out of Stock</span>
                )}
              </div>
              {offer.countInStock > 0 && (
                <>
                  <div className="quantity-section">
                    <label htmlFor="quantity">Quantity</label>
                    <select
                      id="quantity"
                      value={qty}
                      onChange={(e) => setQty(Number(e.target.value))}
                    >
                      {[...Array(offer.countInStock).keys()].map((x) => (
                        <option key={x + 1} value={x + 1}>
                          {x + 1}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button onClick={addToCartHandler} className="add-cart-button">
                    🛒 Add to Cart
                  </button>
                  <button type="button" className="add-cart-button buy-now-button" onClick={buyNow}>
                    Buy Now
                  </button>
                </>
              )}
              <WishlistButton product={product} />
              <PriceWatch product={product._id} variant={selected?._id} />
              <div className="seller-box">
                <span>Sold by</span>
                <Link to={`/seller/${product.seller._id}`}>
                  {product.seller.seller.name}
                </Link>
                <Rating
                  rating={product.seller.seller.rating}
                  numReviews={product.seller.seller.numReviews}
                />
              </div>
            </div>
          </div>

          <section className="reviews-section">
            <div className="section-heading">
              <div>
                <span>WHAT CUSTOMERS SAY</span>
                <h2>Customer Reviews</h2>
              </div>

              <div className="review-count">
                {product.reviews.length} Reviews
              </div>
            </div>
            {product.reviews.length === 0 && (
              <MessageBox>
                There are no reviews yet. Be the first to review this product!
              </MessageBox>
            )}
            <div className="reviews-grid">
              {product.reviews.map((review) => (
                <div className="review-card" key={review._id}>
                  <div className="review-header">
                    <div className="review-user">
                      <div className="user-avatar">
                        {review.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <strong>{review.name}</strong>
                        <small>{review.createdAt.substring(0, 10)}</small>
                      </div>
                    </div>
                    <Rating
                      rating={review.rating}
                      caption=" "
                    />
                  </div>
                  <p>{review.comment}</p>
                </div>
              ))}
            </div>

            <div className="review-form-wrapper">
              {userInfo ? (
                <form
                  className="review-form"
                  onSubmit={submitHandler}
                >
                  <span>SHARE YOUR EXPERIENCE</span>
                  <h2>Write a Customer Review</h2>
                  <div className="form-group">
                    <label htmlFor="rating">Your Rating</label>
                    <select
                      id="rating"
                      value={rating}
                      onChange={(e) => setRating(e.target.value)}
                    >
                      <option value="">Select rating...</option>
                      <option value="1">1 - Poor</option>
                      <option value="2">2 - Fair</option>
                      <option value="3">3 - Good</option>
                      <option value="4">4 - Very Good</option>
                      <option value="5">5 - Excellent</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="comment">Your Review</label>
                    <textarea
                      id="comment"
                      placeholder="Tell us what you think about this product..."
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                  </div>
                  <button
                    className="submit-review-button"
                    type="submit"
                    disabled={loadingReviewCreate}
                  >
                    {loadingReviewCreate ? 'Submitting...' : 'Submit Review'}
                  </button>
                  {errorReviewCreate && (
                    <MessageBox variant="danger">{errorReviewCreate}</MessageBox>
                  )}
                </form>
              ) : (
                <div className="signin-review-box">
                  <h3>Want to leave a review?</h3>
                  <p>
                    Sign in to share your experience with other
                    customers.
                  </p>
                  <Link to="/signin">
                    Sign In
                  </Link>
                </div>
              )}
            </div>
          </section>
          <RelatedProducts productId={productId} />
        </>
      )}
    </div>
  );
}
