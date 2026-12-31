import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import Site from './pages/Site.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './index.css';

const Admin = lazy(() => import('./admin/Admin.jsx'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Suspense fallback={<p className="p-10 text-center">Loading…</p>}>
          <Routes>
            <Route path="/admin/*" element={<Admin />} />
            <Route path="/*" element={<Site />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MotionConfig>
    </ErrorBoundary>
  </StrictMode>,
);
