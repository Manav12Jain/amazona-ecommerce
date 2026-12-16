import { useEffect, useState } from 'react';
import { useSaleRefresh } from '../shopping/SaleClock';
import Axios from 'axios';

// These small product collections should never replace the main Redux results.
export default function useCatalogData(path, delay = 0) {
  const revision = useSaleRefresh();
  const [result, setResult] = useState({});
  useEffect(() => {
    if (!path) return;
    const source = Axios.CancelToken.source();
    const timer = setTimeout(async () => {
      try {
        const { data } = await Axios.get('/api/products/' + path, { cancelToken: source.token });
        if (!source.token.reason) setResult({ path, data });
      } catch (error) {
        if (!Axios.isCancel(error)) setResult({ path, error: true });
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      source.cancel();
    };
  }, [path, delay, revision]);
  return path && result.path === path ? result : {};
}
