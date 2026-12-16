import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import Axios from 'axios';
import { authConfig, getErrorMessage } from '../utils/api';
import { itemKey } from '../utils/cartItem';
import { readStoredValue } from '../utils/storage';

const ListsContext = createContext();
export const useLists = () => useContext(ListsContext);
const guestKey = 'shoppingLists_guest';
const emptyLists = { wishlist: [], saved: [] };

function readLists(key, fallback) {
  try {
    return readStoredValue(key, fallback);
  } catch {
    return fallback;
  }
}

function summary(item, qty) {
  const { name, image, price, countInStock, originalPrice, discount, variantId, variantLabel } = item;
  return {
    _id: item.product || item._id, name, image, price, countInStock, qty,
    originalPrice, discount, variantId, variantLabel,
    hasVariants: Boolean(item.variants?.length),
  };
}

function listUrl(list, item) {
  const path = `/api/lists/${list}/${item._id}`;
  return item.variantId ? path + '?variant=' + item.variantId : path;
}

function saveItem(token, list, item) {
  return Axios.put(
    listUrl(list, item),
    { qty: item.qty },
    authConfig(token)
  );
}

async function loadAccountLists(token) {
  const { data } = await Axios.get('/api/lists', authConfig(token));
  const guest = readLists(guestKey, emptyLists);
  // Carry guest saves through sign-in without overwriting existing quantities.
  for (const list of ['wishlist', 'saved']) {
    for (const item of [...guest[list]].reverse()) {
      if (data[list].some((entry) => itemKey(entry) === itemKey(item))) continue;
      try {
        await saveItem(token, list, item);
        data[list].unshift(item);
      } catch (error) {
        if (error.response?.status !== 404) throw error;
      }
    }
  }
  localStorage.removeItem(guestKey);
  return data;
}

export function ShoppingLists({ user, children }) {
  const token = user?.token;
  const [lists, setLists] = useState(() =>
    token ? emptyLists : readLists(guestKey, emptyLists)
  );
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const historyKey = 'recentProducts_' + (user?._id || 'guest');
  const [recent, setRecent] = useState(() => readLists(historyKey, []));
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    if (token) {
      setLoading(true);
      loadAccountLists(token)
        .then((items) => {
          if (active.current) setLists(items);
        })
        .catch((err) => {
          if (active.current) setError(getErrorMessage(err));
        })
        .finally(() => {
          if (active.current) setLoading(false);
        });
    }
    return () => { active.current = false; };
  }, [token, retry]);

  useEffect(() => {
    try {
      localStorage.setItem(historyKey, JSON.stringify(recent));
    } catch {
      // Browsing can continue with in-memory history if storage is unavailable.
    }
  }, [historyKey, recent]);

  const remember = React.useCallback((product) => {
    setRecent((items) => [
      summary(product, 1),
      ...items.filter((item) => item._id !== product._id),
    ].slice(0, 8));
  }, []);

  async function change(list, product, remove = false) {
    const item = summary(product, product.qty || 1);
    const rest = lists[list].filter((entry) => itemKey(entry) !== itemKey(item));
    const next = { ...lists, [list]: remove ? rest : [item, ...rest] };
    setBusy(true);
    try {
      if (!token) {
        localStorage.setItem(guestKey, JSON.stringify(next));
      } else if (remove) {
        await Axios.delete(listUrl(list, item), authConfig(token));
      } else {
        await saveItem(token, list, item);
      }
      if (!active.current) return false;
      setLists(next);
      return true;
    } catch (err) {
      setError(getErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const value = {
    ...lists, loading, change, recent, remember,
    disabled: loading || busy || Boolean(error),
    clearRecent: () => setRecent([]),
  };

  return (
    <ListsContext.Provider value={value}>
      {error && (
        <div className="alert alert-danger list-error" role="alert">
          Couldn’t sync saved items. {error}
          <button type="button" onClick={() => {
            setError('');
            setRetry((n) => n + 1);
          }}>Retry</button>
        </div>
      )}
      {children}
    </ListsContext.Provider>
  );
}
