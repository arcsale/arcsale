import { Navigate, Route, Routes } from "react-router-dom";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import Login from "./pages/Login.jsx";
import TenantPos from "./pages/TenantPos.jsx";
import { getToken } from "./api.js";

function RequireLogin({ children }) {
  if (!getToken()) return <Navigate replace to="/login" />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Login />} path="/login" />
      <Route
        element={
          <RequireLogin>
            <AdminDashboard />
          </RequireLogin>
        }
        path="/admin"
      />
      <Route element={<TenantPos />} path="/t/:slug" />
      <Route element={<Navigate replace to="/login" />} path="*" />
    </Routes>
  );
}
