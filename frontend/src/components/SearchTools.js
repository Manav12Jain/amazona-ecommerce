import React, { useEffect, useRef, useState } from 'react';

export function Voice({ onResult }) {
  const speech = useRef(null);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => () => {
    const recognition = speech.current;
    if (recognition) {
      recognition.onresult = recognition.onerror = recognition.onend = null;
      recognition.abort();
    }
  }, []);
  function speak() {
    if (listening) {
      speech.current.stop();
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return setMessage('Voice search is unavailable here. Type your search instead.');
    setMessage('');
    try {
      const recognition = new Recognition();
      speech.current = recognition;
      recognition.lang = navigator.language || 'en-US';
      recognition.onresult = (e) => {
        const transcript = e.results[0][0].transcript.trim().replace(/[.?!]$/, '');
        if (transcript) onResult(transcript);
      };
      recognition.onend = () => setListening(false);
      recognition.onerror = (e) => {
        if (e.error !== 'aborted') setMessage(e.error === 'not-allowed'
          ? 'Allow microphone access for voice search or type instead.'
          : 'Could not hear a search. Try again or type instead.');
      };
      recognition.start();
      setListening(true);
    } catch {
      setMessage('Voice search needs a supported browser and a secure connection.');
    }
  }
  return (
    <>
      <button type="button" aria-label="Voice search" aria-pressed={listening} onClick={speak}>
        <i className="fa fa-microphone" aria-hidden="true" /> {listening ? 'Listening…' : 'Voice'}
      </button>
      {message && <small role="status">{message}</small>}
    </>
  );
}

export default function SearchTools({ onResult, open }) {
  return (
    <div className="search-tools" onMouseDown={(e) => e.preventDefault()}>
      <Voice onResult={onResult} />
      <button type="button" onClick={() => open('/assistant?photo=1')}>
        <i className="fa fa-camera" aria-hidden="true" /> Photo
      </button>
      <button type="button" onClick={() => open('/assistant')}>
        <i className="fa fa-comments-o" aria-hidden="true" /> Ask
      </button>
    </div>
  );
}
