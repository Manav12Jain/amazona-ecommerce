import { useEffect, useState } from 'react';
import Axios from 'axios';
import { cartItem } from './cartItem';
import { getErrorMessage } from './api';

// Keep the selection in this checkout URL, separate from the persistent cart.
export default function useBuyNow(search) {
  const selection = new URLSearchParams(search).get('buyNow');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (selection === null) return;
    const match = /^([a-f0-9]{24})\.([1-9]\d*)(?:\.([a-f0-9]{24}))?$/i.exec(selection);
    if (!match) {
      setResult({ selection, items: [], error: 'Invalid Buy Now selection.' });
      return;
    }
    const [, productId, quantity, variantId] = match;
    const qty = Number(quantity);
    let cancelled = false;
    Axios.get('/api/products/' + productId)
      .then(({ data }) => {
        if (cancelled) return;
        if (!Number.isSafeInteger(qty) || data.countInStock < qty) {
          setResult({ selection, items: [], error: 'This quantity is no longer available.' });
        } else {
          setResult({ selection, items: [cartItem(data, qty, variantId)] });
        }
      })
      .catch((error) => {
        if (!cancelled) setResult({ selection, items: [], error: getErrorMessage(error) });
      });
    return () => { cancelled = true; };
  }, [selection]);

  if (selection === null) return null;
  return result?.selection === selection ? result : { loading: true, items: [] };
}
