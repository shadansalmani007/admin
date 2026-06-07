import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../store/authStore.jsx";
import AdminLayout from "../components/layout/AdminLayout";
import Dashboard from "../pages/Dashboard";
import Login from "../pages/Login";
import ProtectedRoute from "./ProtectedRoute";
import Buses from "../pages/buses/Buses";
import CreateBus from "../pages/buses/CreateBus";
import BusForm from "../pages/buses/BusForm";
import BusDetails from "../pages/buses/BusDetails";
import PublishBusFlow from "../pages/buses/PublishBusFlow";
import RoutesPage from "../pages/routes/Routes";
import RouteForm from "../pages/routes/RouteForm";
import RouteDetails from "../pages/routes/RouteDetails";
import Schedules from "../pages/schedules/Schedules";
import ScheduleForm from "../pages/schedules/ScheduleForm";
import ScheduleDetails from "../pages/schedules/ScheduleDetails";
import SchedulePricing from "../pages/schedules/SchedulePricing";
import Bookings from "../pages/bookings/Bookings";
import BookingDetails from "../pages/bookings/BookingDetails";
import Customers from "../pages/customers/Customers";
import CustomerDetails from "../pages/customers/CustomerDetails";
import Pricing from "../pages/pricing/Pricing";
import PricingForm from "../pages/pricing/PricingForm";
import PricingDetails from "../pages/pricing/PricingDetails";
import Loader from "../components/common/Loader";
import { ROUTER_BASENAME } from "../utils/constants";

function RootRedirect() {
  const { isAuthenticated, isReady } = useAuth();

  if (!isReady) {
    return <Loader label="Preparing admin app..." />;
  }

  return <Navigate to={isAuthenticated ? "/dashboard" : "/login"} replace />;
}

function AppRouter() {
  return (
    <BrowserRouter basename={ROUTER_BASENAME}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<Login />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />

            <Route path="/buses" element={<Buses />} />
            <Route path="/buses/new" element={<CreateBus />} />
            <Route path="/buses/:id" element={<BusDetails />} />
            <Route path="/buses/:id/edit" element={<BusForm />} />
            <Route path="/buses/:id/publish-flow" element={<PublishBusFlow />} />

            <Route path="/routes" element={<RoutesPage />} />
            <Route path="/routes/new" element={<RouteForm />} />
            <Route path="/routes/:id" element={<RouteDetails />} />
            <Route path="/routes/:id/edit" element={<RouteForm />} />

            <Route path="/schedules" element={<Schedules />} />
            <Route path="/schedules/new" element={<ScheduleForm />} />
            <Route path="/schedules/:id" element={<ScheduleDetails />} />
            <Route path="/schedules/:id/edit" element={<ScheduleForm />} />
            <Route path="/schedules/:id/pricing" element={<SchedulePricing />} />

            <Route path="/bookings" element={<Bookings />} />
            <Route path="/bookings/:id" element={<BookingDetails />} />

            <Route path="/customers" element={<Customers />} />
            <Route path="/customers/:id" element={<CustomerDetails />} />

            <Route path="/pricing" element={<Pricing />} />
            <Route path="/pricing/new" element={<PricingForm />} />
            <Route path="/pricing/:id" element={<PricingDetails />} />
            <Route path="/pricing/:id/edit" element={<PricingForm />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRouter;
