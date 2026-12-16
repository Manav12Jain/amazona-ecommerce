import React from 'react';

export default function ChatMessages({
  listRef,
  messages,
  messageBody,
  setMessageBody,
  onSubmit,
  emptyMessage,
}) {
  return (
    <>
      <ul ref={listRef}>
        {emptyMessage && messages.length === 0 && <li>{emptyMessage}</li>}
        {messages.map((msg, index) => (
          <li key={index}>
            <strong>{`${msg.name}: `}</strong> {msg.body}
          </li>
        ))}
      </ul>
      <div>
        <form onSubmit={onSubmit} className="row">
          <input
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
            type="text"
            placeholder="type message"
          />
          <button type="submit">Send</button>
        </form>
      </div>
    </>
  );
}
