import { Outlet, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { showToast } from "../../utils/toast";

function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const lastToastKeyRef = useRef("");

  useEffect(() => {
    const notice = location.state?.notice;
    const toastKey = `${location.key || location.pathname}:${notice || ""}`;

    if (!notice || lastToastKeyRef.current === toastKey) {
      return;
    }

    lastToastKeyRef.current = toastKey;
    showToast({
      type: "success",
      title: "Success",
      message: notice,
    });
  }, [location]);

  return (
    <div className="page-backdrop min-h-screen text-slate-800">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="min-h-screen lg:ml-80">
        <Header onMenuClick={() => setSidebarOpen((value) => !value)} />
        <main className="page-enter min-h-[calc(100vh-88px)] px-4 pb-8 pt-5 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
