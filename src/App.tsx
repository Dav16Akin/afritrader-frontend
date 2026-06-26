import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DefaultProviders } from "./components/providers/default.tsx";
import AuthCallback from "./pages/auth/Callback.tsx";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import StorefrontLayout from "./pages/storefront/_components/StorefrontLayout.tsx";
import ShopPage from "./pages/storefront/page.tsx";
import ProductPage from "./pages/storefront/product/page.tsx";
import CartPage from "./pages/cart/page.tsx";
import CheckoutPage from "./pages/checkout/page.tsx";
import OrdersPage from "./pages/orders/page.tsx";
import OrderDetailPage from "./pages/orders/detail/page.tsx";
import VendorDashboard from "./pages/vendor/page.tsx";
import AdminDashboard from "./pages/admin/page.tsx";
import VendorDirectoryPage from "./pages/vendors/page.tsx";
import VendorProfilePage from "./pages/vendors/profile/page.tsx";
import WishlistPage from "./pages/wishlist/page.tsx";
import BulkOrderPage from "./pages/bulk-order/page.tsx";
import WalletPage from "./pages/wallet/page.tsx";
import { useServiceWorker } from "@/hooks/use-service-worker.ts";
import { InstallPrompt } from "@/components/InstallPrompt.tsx";

export default function App() {
  useServiceWorker();
  return (
    <DefaultProviders>
      <BrowserRouter>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route element={<StorefrontLayout />}>
            <Route path="/" element={<Index />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/shop/product/:slug" element={<ProductPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/:orderId" element={<OrderDetailPage />} />
            <Route path="/vendors" element={<VendorDirectoryPage />} />
            <Route path="/vendors/:vendorId" element={<VendorProfilePage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/bulk-order" element={<BulkOrderPage />} />
            <Route path="/wallet" element={<WalletPage />} />
            <Route path="/vendor" element={<VendorDashboard />} />
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
        <InstallPrompt />
      </BrowserRouter>
    </DefaultProviders>
  );
}
