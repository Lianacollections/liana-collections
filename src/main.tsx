import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { takeShortLink } from './lib/analytics';
import './index.css';

// A short bio link like /tiktok becomes the home page before anything shows (see lib/analytics.ts).
takeShortLink();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
