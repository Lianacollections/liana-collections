import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { StoreLayout } from './components/StoreLayout';
import { Toaster } from './components/Toaster';
import { CartProvider } from './lib/cart';
import Chat from './pages/Chat';
import Checkout from './pages/Checkout';
import Home from './pages/Home';
import KitPage from './pages/KitPage';
import OrderPage from './pages/OrderPage';
import ProductPage from './pages/Product';
import Shop from './pages/Shop';
import { usePageTitle } from './lib/hooks';

// The owner screens are only downloaded by the owner.
const AdminLayout = lazy(() => import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminInventory = lazy(() => import('./pages/admin/AdminInventory'));
const AdminMoney = lazy(() => import('./pages/admin/AdminMoney'));
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'));
const AdminChats = lazy(() => import('./pages/admin/AdminChats'));
const AdminBanner = lazy(() => import('./pages/admin/AdminBanner'));
const Credits = lazy(() => import('./pages/Credits'));

function NotFound() {
  usePageTitle('Page not found');
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-24 text-center">
      <h1 className="text-xl font-extrabold">That page isn't here</h1>
      <p className="text-[13px] text-muted">The link may be old. The shop is this way.</p>
      <Link to="/" className="mt-2 rounded-xl bg-ink px-6 py-3 text-[13px] font-bold text-white">Back to the shop</Link>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <CartProvider>
        <Suspense fallback={<div className="min-h-screen bg-cream" />}>
          <Routes>
            <Route element={<StoreLayout />}>
              <Route index element={<Home />} />
              <Route path="shop" element={<Shop />} />
              <Route path="product/:slug" element={<ProductPage />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="chat" element={<Chat />} />
              <Route path="order/:id" element={<OrderPage />} />
              <Route path="credits" element={<Credits />} />
              <Route path="kit/:slug" element={<KitPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="inventory" element={<AdminInventory />} />
              <Route path="money" element={<AdminMoney />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="chats" element={<AdminChats />} />
              <Route path="banner" element={<AdminBanner />} />
            </Route>
          </Routes>
        </Suspense>
        <Toaster />
      </CartProvider>
    </BrowserRouter>
  );
}
