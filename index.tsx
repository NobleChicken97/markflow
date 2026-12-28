import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { PrintView } from './components/PrintView';
import './index.css';
import 'katex/dist/katex.min.css';
import 'highlight.js/styles/github-dark.css';

const params = new URLSearchParams(window.location.search);
const isPrintView = params.get('print') === '1' || window.location.hash === '#print';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>{isPrintView ? <PrintView /> : <App />}</React.StrictMode>
);
