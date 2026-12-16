import React, { useEffect, useState } from 'react';

const change = 'amazona-sale-change';
let lastChange;

// A sale can appear in several shelves. Refresh each data source once per boundary.
export function useSaleBoundary(date) {
  useEffect(() => {
    if (!date) return;
    const target = Date.parse(date);
    let timeout;
    function check() {
      const delay = target - Date.now() + 150;
      if (delay > 0) timeout = setTimeout(check, Math.min(delay, 2147483647));
      else if (lastChange !== target) {
        lastChange = target;
        window.dispatchEvent(new Event(change));
      }
    }
    check();
    return () => clearTimeout(timeout);
  }, [date]);
}

export function useSaleRefresh() {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener(change, refresh);
    return () => window.removeEventListener(change, refresh);
  }, []);
  return revision;
}

export function remaining(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0')).join(':');
}

export default function SaleClock({ sale }) {
  const [now, setNow] = useState(Date.now);
  useSaleBoundary(sale.changeAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const time = Date.parse(sale.changeAt) - now;
  return (
    <span className="flash-clock" role="timer">
      {time > 0 ? (sale.active ? 'Flash sale ends in ' : 'Flash sale starts in ') + remaining(time)
        : 'Check current price'}
    </span>
  );
}
