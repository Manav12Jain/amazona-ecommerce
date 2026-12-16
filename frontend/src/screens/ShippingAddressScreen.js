import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { saveShippingAddress } from '../actions/cartActions';
import { useDelivery } from '../components/DeliveryLocation';
import Axios from 'axios';
import { authConfig, getErrorMessage } from '../utils/api';
import { USER_ADDRESS_MAP_CONFIRM } from '../constants/userConstants';
import MessageBox from '../components/MessageBox';
import CheckoutSteps from '../components/CheckoutSteps';

export default function ShippingAddressScreen() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const dispatch = useDispatch();

  const userSignin = useSelector((state) => state.userSignin);
  const { userInfo } = userSignin;

  const cart = useSelector((state) => state.cart);
  const { shippingAddress } = cart;

  const { destination } = useDelivery();
  const map = useSelector((state) => state.userAddressMap.address);
  const [fields, setFields] = useState(() => ({
    ...shippingAddress, ...(map && { lat: map.lat, lng: map.lng }),
  }));
  const [entries, setEntries] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const managing = useLocation().pathname === '/addresses';
  const { fullName = '', address = '', country = '', lat, lng } = fields;
  const city = fields.city ?? destination?.city ?? '';
  const postalCode = fields.postalCode ?? destination?.postalCode ?? '';
  const addressFields = { fullName, address, city, postalCode, country, lat, lng };

  useEffect(() => {
    if (!userInfo) {
      navigate('/signin?redirect=' + encodeURIComponent('/shipping' + search));
      return;
    }
    dispatch({ type: USER_ADDRESS_MAP_CONFIRM, payload: null });
    let active = true;
    Axios.get('/api/users/addresses', authConfig(userInfo.token)).then(({ data }) => {
      if (!active) return;
      setEntries(data);
      setFields((current) => {
        if (current._id && !data.some((row) => row._id === current._id)) return data[0] || {};
        if (!Object.keys(current).length) return data[0] || current;
        return current;
      });
    }).catch((err) => { if (active) setError(getErrorMessage(err)); });
    return () => { active = false; };
  }, [dispatch, navigate, search, userInfo]);

  const currentId = fields._id || '';
  const choose = (row) => {
    setFields(row || {});
    setError('');
  };

  const change = (event) => {
    const { id, value } = event.target;
    setFields({ ...fields, [id]: value, ...(id !== 'fullName' && { lat: undefined, lng: undefined }) });
  };

  const updateBook = async (action) => {
    if (action === 'delete' && !window.confirm('Remove this saved address?')) return;
    const method = action === 'add' ? 'post' : action === 'delete' ? 'delete' : 'put';
    setBusy(true);
    setError('');
    try {
      const { data } = await Axios({
        url: '/api/users/addresses' + (method === 'post' ? '' : '/' + currentId),
        method, ...authConfig(userInfo.token), data: { ...addressFields, makeDefault: action === 'default' },
      });
      setEntries(data);
      const next = action === 'add' ? data[data.length - 1] :
        data.find((row) => row._id === currentId) || data[0];
      choose(next);
      if (action === 'default' || currentId === shippingAddress._id || !data.length) {
        dispatch(saveShippingAddress(next || {}));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitHandler = (e) => {
    e.preventDefault();

    if (managing) return updateBook(currentId ? 'edit' : 'add');

    let moveOn = true;

    if (lat == null || lng == null) {
      moveOn = window.confirm(
        'You did not set your location on map. Continue?'
      );
    }

    if (moveOn) {
      dispatch(saveShippingAddress({ ...addressFields, _id: currentId }));

      navigate('/payment' + search);
    }
  };

  const chooseOnMap = () => {
    dispatch(saveShippingAddress({ ...addressFields, _id: currentId }));

    navigate('/map' + search);
  };

  return (
    <div className="checkout-page">
      {!managing && <CheckoutSteps step1 step2 />}
      <div className="checkout-header">
        <span className="section-label">CHECKOUT</span>
        <h1>{managing ? 'Saved Addresses' : 'Shipping Address'}</h1>
        <p>Where should we deliver your order?</p>
      </div>

      <div className="shipping-card">
        <div className="shipping-card-header">
          <div>
            <h2>Delivery Information</h2>
            <p>Enter the address where you'd like your order delivered.</p>
          </div>

          <div className="secure-badge">🔒 Secure</div>
        </div>
        {error && <MessageBox variant="danger">{error}</MessageBox>}
        {entries.length > 0 && (
          <div className="address-book checkout-extra">
            <label htmlFor="address-book">Saved addresses</label>
            <select id="address-book" value={currentId} disabled={busy}
              onChange={(event) => choose(entries.find((row) => row._id === event.target.value))}>
              <option value="">New address</option>
              {entries.map((row, index) => (
                <option key={row._id} value={row._id}>
                  {index === 0 ? 'Default · ' : ''}{row.fullName} · {row.address}, {row.city}
                </option>
              ))}
            </select>
            {currentId && (
              <div className="address-actions">
                <button type="button" className="list-link" disabled={busy} onClick={() => choose()}>New address</button>
                {entries[0]._id !== currentId && (
                  <button type="button" className="list-link" disabled={busy}
                    onClick={() => updateBook('default')}>Make default</button>
                )}
                <button type="button" className="list-link" disabled={busy}
                  onClick={() => updateBook('delete')}>Remove</button>
              </div>
            )}
          </div>
        )}
        <form onSubmit={submitHandler}>
          <div className="shipping-input">
            <label htmlFor="fullName">Full Name</label>
            <input
              type="text"
              id="fullName"
              placeholder="Enter your full name"
              value={fullName}
              onChange={change}
              required
            />
          </div>

          <div className="shipping-input">
            <label htmlFor="address">Street Address</label>
            <input
              type="text"
              id="address"
              placeholder="House number, street, area"
              value={address}
              onChange={change}
              required
            />
          </div>

          <div className="shipping-row">
            <div className="shipping-input">
              <label htmlFor="city">City</label>
              <input
                type="text"
                id="city"
                placeholder="Enter city"
                value={city}
                onChange={change}
                required
              />
            </div>

            <div className="shipping-input">
              <label htmlFor="postalCode">Postal Code</label>
              <input
                type="text"
                id="postalCode"
                placeholder="Enter postal code"
                value={postalCode}
                onChange={change}
                required
              />
            </div>
          </div>

          <div className="shipping-input">
            <label htmlFor="country">Country</label>
            <input
              type="text"
              id="country"
              placeholder="Enter country"
              value={country}
              onChange={change}
              required
            />
          </div>

          {!managing && <>
          <button className="list-link address-save" type="button" disabled={busy}
            onClick={(event) => {
              if (event.currentTarget.form.reportValidity()) updateBook(currentId ? 'edit' : 'add');
            }}>
            {currentId ? 'Update saved address' : 'Save this address'}
          </button>
          <div className="location-section">
            <div>
              <h3>📍 Delivery Location</h3>
              <p>
                Choose your exact location on the map
                for more accurate delivery.
              </p>
            </div>
            <button
              type="button"
              className="map-button"
              onClick={chooseOnMap}
            >
              Choose on Map
            </button>
          </div>
          </>}
          <button className="continue-button" type="submit" disabled={busy}>
            {managing ? (currentId ? 'Update saved address' : 'Save this address') : 'Continue to Payment →'}
          </button>
        </form>
      </div>

      <div className="checkout-trust">
        <span>🔒</span>
        Your information is secure and will only be used
        to deliver your order.
      </div>
    </div>
  );
}
