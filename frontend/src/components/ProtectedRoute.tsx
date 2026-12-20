import { Navigate, Outlet, useLocation } from "react-router-dom";
import AvisoAssinatura from "./AvisoAssinatura";

export default function ProtectedRoute() {
  const location = useLocation();
  const token = localStorage.getItem("token");

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <AvisoAssinatura />
      <div className="min-h-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
