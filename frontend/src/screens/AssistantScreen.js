import React, { useEffect, useRef, useState } from 'react';
import { StoreLink } from '../components/ProductShelf';
import Axios from 'axios';
import { Voice } from '../components/SearchTools';
import { getErrorMessage } from '../utils/api';
import { Price } from '../components/ProductOptions';
import { useSaleRefresh } from '../shopping/SaleClock';
import MessageBox from '../components/MessageBox';

const due = (item) => item.flash && Date.parse(item.flash.changeAt) <= Date.now();

async function refreshAnswer(answer) {
  if (answer.request) {
    const { data } = await Axios.post('/api/shopping/assistant', answer.request);
    return data;
  }
  // Keep photo matches in their original order without retaining or resending the photo.
  const items = await Promise.all(answer.items.map(async (item) => {
    if (!due(item)) return item;
    const { data } = await Axios.get('/api/products/' + item._id);
    return data.countInStock ? data : null;
  }));
  return { items: items.filter(Boolean), message: answer.message };
}

export default function Assistant({ search }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef();
  const last = messages[messages.length - 1];
  const revision = useSaleRefresh();
  const updating = last?.items.some(due);

  useEffect(() => {
    if (!updating) return;
    let active = true;
    function replace(result) {
      if (active) setMessages((rows) => rows[rows.length - 1] === last
        ? [...rows.slice(0, -1), { ...last, ...result }] : rows);
    }
    const unavailable = () => replace({ items: [], message: 'Prices changed. Please search again for current offers.' });
    refreshAnswer(last).then((result) => {
      if (result.items.some(due)) unavailable();
      else replace(result);
    }).catch(unavailable);
    return () => { active = false; };
  }, [last, updating, revision]);

  async function ask(text, photo) {
    if (busy || !text.trim()) return;
    setBusy(true);
    setError('');
    try {
      let result;
      if (photo) {
        if (photo.size > 8388608) throw Error('Select a photo up to 8 MB.');
        const form = new FormData();
        form.append('image', photo);
        const { data } = await Axios.post('/api/shopping/image', form);
        result = { items: data, message: data.length
          ? 'Closest matches by color and shape, starting with the most similar.'
          : 'No comparable product photos are available right now.' };
      } else {
        const context = last?.items.map((p) => p._id) || [];
        const request = { question: text, context };
        const { data } = await Axios.post('/api/shopping/assistant', request);
        result = { ...data, request };
      }
      setMessages((previous) => [...previous.slice(-7), { ...result, text }]);
      setQuestion('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="admin-dashboard shopping-page">
      <div className="dashboard-header">
        <div>
          <div className="dashboard-eyebrow">SHOPPING ASSISTANT</div>
          <h1>Find the right product</h1>
          <p>Search by brand, size or budget. Compare prices or match a photo.</p>
        </div>
      </div>
      <section className="dashboard-card business">
        <form onSubmit={(e) => { e.preventDefault(); ask(question); }}>
          <label>Ask about the catalog
            <input value={question} maxLength="300" disabled={busy} placeholder="Try shirts under $150"
              onChange={(e) => setQuestion(e.target.value)} />
          </label>
          <button disabled={busy || !question.trim()}>Ask</button>
          <Voice onResult={(text) => setQuestion(text)} />
          <button type="button" disabled={busy} onClick={() => file.current.click()}>
            <i className="fa fa-camera" /> Search by photo
          </button>
          <input hidden type="file" accept="image/jpeg,image/png,image/webp" ref={file} aria-label="Product photo"
            onChange={(e) => {
              const photo = e.target.files[0];
              if (photo) ask('Photo · ' + photo.name, photo);
              e.target.value = '';
            }} />
        </form>
        {search.includes('photo=1') && !last && <p>Select Search by photo to choose a JPEG, PNG or WebP up to 8 MB.</p>}
        <small>Photos are compared in memory and discarded. Answers use current store listings.</small>
        <div className="biz-group shopping-prompts">
          {['Show me deals', 'Cheapest shirts', ...(last?.items.length > 1 ? ['Compare these', 'Show cheaper ones'] : [])]
            .map((text) => <button key={text} disabled={busy} onClick={() => ask(text)}>{text}</button>)}
          {last && <button disabled={busy} onClick={() => { setMessages([]); setError(''); }}>Start over</button>}
        </div>
        {error && <MessageBox variant="danger">{error}</MessageBox>}
        <div aria-live="polite">
          {(busy || updating) && <p>Finding matches…</p>}
          {last && !updating && (
            <>
              <p><strong>{last.text}</strong></p>
              <p>{last.message}</p>
              <div className="shopping-matches">
                {last.items.map((item) => (
                  <StoreLink key={item._id} item={{ ...item, variantId: item.variant }}>
                    <img src={item.image} alt="" />
                    <div>
                      <strong>{item.name}</strong>
                      {item.label && <p>{item.label}</p>}
                      <p><Price item={item} /></p>
                      {item.count > 0 && <small>{item.count} in stock{item.rating > 0 && ' · ★ ' + item.rating.toFixed(1)}</small>}
                    </div>
                  </StoreLink>
                ))}
              </div>
            </>
          )}
        </div>
        {messages.length > 1 && <details><summary>Earlier questions</summary>
          {messages.slice(0, -1).map((row, i) => <p key={i}><strong>{row.text}</strong> · {row.items.some(due) ? 'Offer changed' : row.message}</p>)}
        </details>}
      </section>
    </div>
  );
}
