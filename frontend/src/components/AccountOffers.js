import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useSaleRefresh } from '../shopping/SaleClock';
import Axios from 'axios';
import { authConfig, getErrorMessage } from '../utils/api';
import ProductShelf, { StoreLink } from './ProductShelf';
import MessageBox from './MessageBox';

const Account = createContext();
export const useOffers = () => useContext(Account);

function usePrivateData(path, token) {
  const revision = useSaleRefresh();
  const [result, setResult] = useState({});
  useEffect(() => {
    if (!token) return;
    let active = true;
    Axios.get('/api/shopping/' + path, authConfig(token)).then(({ data }) => {
      if (active) setResult({ data });
    }).catch((e) => { if (active) setResult({ error: getErrorMessage(e) }); });
    return () => { active = false; };
  }, [path, token, revision]);
  return result;
}

export function PurchasePicks() {
  const { token } = useOffers();
  const { data } = usePrivateData('purchases', token);
  return <ProductShelf id="purchase-picks" title="Based on recent purchases" products={data} />;
}

export function OffersProvider({ token, children }) {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const unread = rows.filter((item) => item.unread).length;
  useEffect(() => {
    if (!token) return;
    const refresh = async () => {
      if (document.hidden) return;
      const request = ++sequence.current;
      try {
        const { data } = await Axios.get('/api/shopping/alerts', authConfig(token));
        if (request === sequence.current) {
          setRows(data);
          setError('');
        }
      } catch (e) {
        if (request === sequence.current) setError(getErrorMessage(e));
      }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      sequence.current++;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [token]);
  async function update(method, path = '', data) {
    setBusy(true);
    setError('');
    sequence.current++;
    try {
      const result = await Axios({ ...authConfig(token), method, url: '/api/shopping/alerts' + path, data });
      sequence.current++;
      setRows(result.data);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Account.Provider value={{ token, rows, update, busy, error, unread }}>
      {children}
    </Account.Provider>
  );
}

export function PriceWatch({ product, variant }) {
  const { token, rows, update, busy, error } = useOffers();
  if (!token) return null;
  const row = rows.find((item) => item.product === product && (item.variant || null) === (variant || null));
  return (
    <div className="price-watch">
      <button type="button" className="list-link" disabled={busy} aria-pressed={Boolean(row)}
        onClick={() => row ? update('delete', '/' + row._id) : update('post', '', { product, variant })}>
        <i className={row ? 'fa fa-bell' : 'fa fa-bell-o'} /> {row ? 'Stop price alerts' : 'Alert me when the price drops'}
      </button>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

export default function AccountOffers() {
  const { token, rows, update, busy, error, unread } = useOffers();
  const { data, error: pointsError } = usePrivateData('rewards', token);
  return (
    <div className="admin-dashboard shopping-page">
      <div className="dashboard-header"><div>
        <div className="dashboard-eyebrow">YOUR ACCOUNT</div>
        <h1>Rewards &amp; alerts</h1>
      </div></div>
      <div className="business">
        <section className="dashboard-card">
          <h2>{data ? data.balance + ' points' : 'Reward points'}</h2>
          {pointsError && <MessageBox variant="danger">{pointsError}</MessageBox>}
          {data && <p>{data.earned} earned · {data.spent} redeemed · ${Math.floor(data.balance / 100)} available at checkout</p>}
          <p>Earn 1 point per whole dollar of merchandise on each paid, delivered order after discounts.
            Use 100 points for $1 off instead of a coupon. Returns and cancellations adjust your balance.</p>
          {data?.history.length > 0 && <details>
            <summary>Points by order</summary>
            {data.history.map((row) => (
              <div className="biz-line" key={row.id}>
                <StoreLink to={'/order/' + row.id}>{new Date(row.date).toLocaleDateString()} · {row.id.slice(-8)}</StoreLink>
                <span>{row.earned} earned · {row.spent} used{row.restored > 0 && ' · ' + row.restored + ' restored'}</span>
              </div>
            ))}
          </details>}
        </section>
        <section className="dashboard-card">
          <div className="biz-line">
            <h2>Price alerts</h2>
            {unread > 0 && <button disabled={busy} onClick={() => update('put', '/read')}>Mark all read</button>}
          </div>
          {error && <MessageBox variant="danger">{error}</MessageBox>}
          {!rows.length && <p>Select “Alert me when the price drops” on a product to follow its price here.</p>}
          {rows.map((item) => (
            <div key={item._id} className="biz-line">
              {item.unavailable ? <span>Item unavailable</span> : (
                <div>
                  <StoreLink item={{ product: item.product, variantId: item.variant }}>
                    {item.name} {item.label}
                  </StoreLink>
                  {item.droppedAt && <p><strong>{item.unread && 'New · '}Price dropped from ${item.previous.toFixed(2)} to
                    {' $' + item.droppedTo.toFixed(2)}</strong> · {new Date(item.droppedAt).toLocaleString()}</p>}
                  <p>Current price · ${item.price.toFixed(2)}</p>
                </div>
              )}
              <button disabled={busy} onClick={() => update('delete', '/' + item._id)}>Stop alerts</button>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
