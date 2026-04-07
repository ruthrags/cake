import { Navigate, Route, Routes } from "react-router-dom";
import { useApp } from "../hooks/useApp";
import { AppLayout } from "../components/layout/AppLayout";
import { HomePage } from "../pages/HomePage";
import { CatalogPage } from "../pages/CatalogPage";
import { CakeDetailPage } from "../pages/CakeDetailPage";
import { CustomizationPage } from "../pages/CustomizationPage";
import { CartPage } from "../pages/CartPage";
import { CheckoutPage } from "../pages/CheckoutPage";
import { OrderTrackingPage } from "../pages/OrderTrackingPage";
import { ProfilePage } from "../pages/ProfilePage";
import { AdminDashboardPage } from "../pages/AdminDashboardPage";
import { LoginPage } from "../pages/LoginPage";
import { SignupPage } from "../pages/SignupPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { FlashPage } from "../pages/FlashPage";

function ProtectedRoute({ children }) {
  const { token } = useApp();
  return token ? children : <Navigate to="/login" replace />;
}

function AdminRoute({ children }) {
  const { token, user } = useApp();
  if (!token) return <Navigate to="/login" replace />;
  return user?.role === "admin" ? children : <Navigate to="/" replace />;
}

function CustomerRoute({ children }) {
  const { token, user } = useApp();
  if (!token) return <Navigate to="/login" replace />;
  return user?.role === "customer" ? children : <Navigate to="/admin" replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/catalog/:cakeId" element={<CakeDetailPage />} />
        <Route
          path="/customization"
          element={
            <CustomerRoute>
              <CustomizationPage />
            </CustomerRoute>
          }
        />
        <Route
          path="/cart"
          element={
            <CustomerRoute>
              <CartPage />
            </CustomerRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <CustomerRoute>
              <CheckoutPage />
            </CustomerRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <OrderTrackingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminDashboardPage />
            </AdminRoute>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/flash" element={<FlashPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
