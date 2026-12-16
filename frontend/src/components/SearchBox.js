import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { readPreference, savePreference, searchHistory } from '../utils/discovery';
import SearchTools from './SearchTools';
import useCatalogData from '../utils/useCatalogData';

export default function SearchBox({ userId }) {
  const navigate = useNavigate();
  const location = useLocation();
  const container = useRef(null);
  const input = useRef(null);
  const historyKey = 'recentSearches_' + (userId || 'guest');
  const [history, setHistory] = useState(() => {
    const saved = readPreference(historyKey, []);
    return Array.isArray(saved) ? saved.filter((q) => typeof q === 'string').slice(0, 8) : [];
  });
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const term = name.trim();
  const path = open && term ? 'suggestions?q=' + encodeURIComponent(term) : null;
  const { data, error } = useCatalogData(path, 180);
  const options = term ? data || [] : history.map((entry) => ({ name: entry }));
  const expanded = open && Boolean(term || history.length);

  useEffect(() => {
    setOpen(false);
    setActive(-1);
  }, [location]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  const remember = (next) => {
    setHistory(next);
    savePreference(historyKey, next);
  };

  const search = (option) => {
    const value = option?.name || term;
    if (value) remember(searchHistory(history, value));
    setName(value);
    setOpen(false);
    setActive(-1);
    input.current.blur();
    navigate(option?._id ? '/product/' + option._id : '/search/name/' + encodeURIComponent(value));
  };

  const tools = !term && <SearchTools open={navigate} onResult={(value) => search({ name: value })} />;

  const handleKey = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (!options.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = active < 0 && step < 0 ? options.length - 1
        : (active + step + options.length) % options.length;
      setActive(next);
      document.getElementById('suggestion-' + next)?.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <div ref={container} className="catalog-search"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <form className="search" role="search" onSubmit={(e) => {
        e.preventDefault();
        search(open ? options[active] : null);
      }}>
        <div className="row">
          <input type="text" name="q" id="q" ref={input} role="combobox"
            autoComplete="off" aria-label="Search products" aria-autocomplete="list"
            aria-expanded={expanded} aria-controls={expanded ? 'suggestions' : undefined}
            aria-activedescendant={expanded && options[active] ? 'suggestion-' + active : undefined}
            value={name} onKeyDown={handleKey}
            onFocus={() => { setOpen(true); setActive(-1); }}
            onClick={() => setOpen(true)}
            onChange={(e) => { setName(e.target.value); setActive(-1); setOpen(true); }}
          />
          <button className="primary" type="submit" aria-label="Search">
            <i className="fa fa-search" aria-hidden="true" />
          </button>
        </div>
      </form>
      {open && !term && !expanded && (
        <div className="search-tools-only">{tools}</div>
      )}
      {expanded && (
        <div className="search-popover" onMouseDown={(e) => e.preventDefault()}>
          {tools}
          {!term && (
            <div className="history-heading">
              <strong>Recent searches</strong>
              <button type="button" onClick={() => remember([])}>Clear history</button>
            </div>
          )}
          <ul id="suggestions" role="listbox" aria-label={term ? 'Products' : 'Recent searches'}>
            {options.map((option, i) => (
              <li key={option._id || option.name} id={'suggestion-' + i}
                role="option" aria-selected={active === i}
                onClick={() => search(option)}>
                {option.image && <img src={option.image} alt="" />}
                <span>{option.name}</span>
                {option._id && <strong>${option.price}</strong>}
              </li>
            ))}
          </ul>
          {term && !options.length && (
            <div role="status">{error ? 'Press Enter to search' : data ? 'No matching products' : 'Searching…'}</div>
          )}
        </div>
      )}
    </div>
  );
}
