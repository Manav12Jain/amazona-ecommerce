import React from 'react';
import { Provider } from 'react-redux';
import ReactDOM from 'react-dom';
import { createRoot } from 'react-dom/client';
import 'font-awesome/css/font-awesome.min.css';
import './index.css';
import App from './App';
import * as serviceWorker from './serviceWorker';
import store from './store';

const container = document.getElementById('root');
const app = (
  <Provider store={store}>
    <React.StrictMode>
      <App />
    </React.StrictMode>
  </Provider>
);

// An already-running React Scripts dev server may still hold the previous renderer in memory.
if (ReactDOM.version.startsWith('17.')) {
  ReactDOM.render(app, container);
} else {
  createRoot(container).render(app);
}

serviceWorker.unregister();
