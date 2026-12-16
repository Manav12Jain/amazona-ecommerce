import { business } from '../business/api';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Axios from 'axios';
import { authConfig } from '../utils/api';
import { useNavigate, useParams } from 'react-router-dom';
import { detailsProduct, updateProduct } from '../actions/productActions';
import ProductOptionsEditor from '../components/ProductOptionsEditor';
import LoadingBox from '../components/LoadingBox';
import MessageBox from '../components/MessageBox';
import { PRODUCT_UPDATE_RESET } from '../constants/productConstants';

export default function ProductEditScreen() {
  const navigate = useNavigate();
  const { id: productId } = useParams();

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [countInStock, setCountInStock] = useState('');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');

  const [options, setOptions] = useState({ images: [], variants: [], specifications: [] });
  const [discount, setDiscount] = useState('');
  const hasVariants = options.variants.length > 0;
  const inventory = hasVariants
    ? options.variants.reduce((sum, row) => sum + Number(row.countInStock || 0), 0)
    : countInStock;

  const [loadingUpload, setLoadingUpload] = useState(false);
  const [errorUpload, setErrorUpload] = useState('');

  const productDetails = useSelector((state) => state.productDetails);
  const { loading, error, product } = productDetails;

  const productUpdate = useSelector((state) => state.productUpdate);
  const {
    loading: loadingUpdate,
    error: errorUpdate,
    success: successUpdate,
  } = productUpdate;

  const userSignin = useSelector((state) => state.userSignin);
  const { userInfo } = userSignin;
  const listPath = userInfo?.isSeller && !userInfo.isAdmin ? '/productlist/seller' : '/productlist';

  const dispatch = useDispatch();

  useEffect(() => {
    dispatch({ type: PRODUCT_UPDATE_RESET });
    dispatch(detailsProduct(productId, true));
    business(userInfo.token, 'categories').then(setCategories).catch(() => setCategories([]));
  }, [dispatch, productId, userInfo.token]);

  useEffect(() => {
    if (successUpdate) {
      dispatch({ type: PRODUCT_UPDATE_RESET });
      navigate(listPath);
      return;
    }

    if (product?._id === productId) {
      setName(product.name);
      setPrice(product.basePrice ?? product.price);
      setDiscount(product.discount || '');
      setOptions({
        images: product.images || [],
        variants: product.variants || [],
        specifications: product.specifications || [],
      });
      setImage(product.image);
      setCategory(product.category);
      setUnitCost(product.unitCost ?? '');
      setCountInStock(product.countInStock);
      setBrand(product.brand);
      setDescription(product.description);
    }
  }, [
    product,
    dispatch,
    productId,
    successUpdate,
    listPath,
    navigate,
  ]);

  const unpublished = product && ((product.publication && product.publication !== 'Published') ||
    /^sample name \d+$/.test(product.name));

  const submitHandler = (e, draft = false) => {
    e.preventDefault();

    dispatch(
      updateProduct({
        _id: productId,
        version: product.__v,
        unitCost,
        intent: draft ? 'draft' : unpublished ? 'submit' : 'save',
        name,
        price,
        basePrice: price,
        discount: Number(discount),
        ...options,
        image,
        category,
        brand,
        countInStock: inventory,
        description,
      })
    );
  };

  const uploadFileHandler = async (e, additional = false) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    if (additional) e.target.value = '';

    setLoadingUpload(true);
    setErrorUpload('');

    try {
      for (const file of files) {
        const form = new FormData();
        form.append('image', file);
        const { data } = await Axios.post('/api/uploads', form, authConfig(userInfo.token));
        if (additional) {
          setOptions((prev) => ({ ...prev, images: [...prev.images, data] }));
        } else {
          setImage(data);
        }
      }
    } catch (error) {
      setErrorUpload(error.response?.data?.message || error.message);
    } finally {
      setLoadingUpload(false);
    }
  };

  return (
    <div className="product-edit-page">
      <div className="product-edit-header">
        <div>
          <span className="section-label">SELLER PANEL</span>
          <h1>Edit Product</h1>
          <p>Update your product information, pricing and inventory.</p>
        </div>
        <button
          type="button"
          className="back-product-button"
          onClick={() => navigate(listPath)}
        >
          ← Back to Products
        </button>
      </div>
      {loadingUpdate && <LoadingBox />}
      {errorUpdate && (
        <MessageBox variant="danger">{errorUpdate}</MessageBox>
      )}
      {loading ? (
        <LoadingBox />
      ) : error ? (
        <MessageBox variant="danger">{error}</MessageBox>
      ) : (
        <form
          className="product-edit-card"
          onSubmit={submitHandler}
        >
          <div className="product-edit-section">
            <div className="product-section-heading">
              <div className="product-section-icon">📦</div>
              <div>
                <h2>Product Information</h2>
                <p>Enter the basic details of your product.</p>
              </div>
            </div>

            <div className="product-form-grid">
              <div className="product-input-group full-width">
                <label htmlFor="name">Product Name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="Enter product name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="product-input-group">
                <label htmlFor="price">Price</label>
                <div className="price-input">
                  <span>$</span>
                  <input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="product-input-group">
                <label htmlFor="unitCost">Unit cost ($) · Private</label>
                <input id="unitCost" type="number" min="0" step="0.01" placeholder="Optional"
                  value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
              </div>
              <div className="product-input-group">
                <label htmlFor="countInStock">
                  {hasVariants ? 'Inventory from variants' : 'Inventory'}
                </label>
                <input
                  id="countInStock"
                  type="number"
                  min="0"
                  placeholder="Enter stock quantity"
                  value={inventory}
                  readOnly={hasVariants}
                  onChange={(e) => setCountInStock(e.target.value)}
                  required
                />
              </div>

              <div className="product-input-group">
                <label htmlFor="discount">Discount (%)</label>
                <input id="discount" type="number" min="0" max="100" step="1"
                  value={discount} placeholder="0" onChange={(e) => setDiscount(e.target.value)} />
              </div>

              <div className="product-input-group">
                <datalist id="catalog-categories">
                  {categories.map((entry) => <option key={entry} value={entry} />)}
                </datalist>
                <label htmlFor="category">Category</label>
                <input
                  list="catalog-categories"
                  id="category"
                  type="text"
                  placeholder="e.g. Electronics"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                />
              </div>

              <div className="product-input-group">
                <label htmlFor="brand">Brand</label>
                <input
                  id="brand"
                  type="text"
                  placeholder="e.g. Apple"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div className="product-edit-section">
            <div className="product-section-heading">
              <div className="product-section-icon image-section-icon">🖼</div>
              <div>
                <h2>Product Image</h2>
                <p>Add an image URL or upload an image from your computer.</p>
              </div>
            </div>

            <div className="image-edit-layout">
              <div className="product-image-preview">
                {image ? (
                  <img src={image} alt={name || 'Product preview'} />
                ) : (
                  <div className="no-image-preview">
                    <span>🖼</span>
                    <p>No image</p>
                  </div>
                )}
              </div>

              <div className="image-controls">
                <div className="product-input-group">
                  <label htmlFor="image">Image URL</label>
                  <input
                    id="image"
                    type="text"
                    placeholder="https://example.com/image.jpg"
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                  />
                </div>
                <div className="upload-divider">
                  <span>OR</span>
                </div>
                <div className="product-input-group">
                  <label htmlFor="imageFile">Upload Image</label>
                  <input
                    type="file"
                    disabled={loadingUpload}
                    id="imageFile"
                    accept="image/*"
                    onChange={uploadFileHandler}
                  />
                </div>
                {loadingUpload && <LoadingBox />}
                {errorUpload && (
                  <MessageBox variant="danger">{errorUpload}</MessageBox>
                )}
              </div>
            </div>
          </div>

          <div className="product-edit-section">
            <div className="product-section-heading">
              <div className="product-section-icon description-icon">✎</div>
              <div>
                <h2>Description</h2>
                <p>Tell customers what makes this product special.</p>
              </div>
            </div>

            <div className="product-input-group">
              <label htmlFor="description">Product Description</label>
              <textarea
                id="description"
                rows="6"
                placeholder="Enter a detailed product description..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>
          </div>

          <ProductOptionsEditor options={options} setOptions={setOptions}
            uploading={loadingUpload} upload={uploadFileHandler} />
          {unpublished && <p>{product.publication || 'Draft'} {product.decision}</p>}
          {!userInfo.isAdmin && product.publication === 'Published' &&
            <p>Changes to listing details require approval again. Price, discount and stock changes go live immediately.</p>}
          <div className="product-edit-actions business-actions">
            <button
              type="button"
              className="cancel-product-button"
              onClick={() => navigate(listPath)}
            >
              Cancel
            </button>
            <button
              type="button" className="cancel-product-button"
              onClick={(e) => {
                if (!e.currentTarget.form.reportValidity()) return;
                if (unpublished || window.confirm('Save as a draft and remove this product from the storefront?')) {
                  submitHandler(e, true);
                }
              }}
              disabled={loadingUpdate || loadingUpload}
            >
              Save draft
            </button>
            <button
              type="submit"
              className="save-product-button"
              disabled={loadingUpdate || loadingUpload}
            >
              {loadingUpdate ? 'Saving...' : unpublished
                  ? (userInfo.isAdmin ? 'Publish' : 'Submit for approval') : 'Save Product →'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
