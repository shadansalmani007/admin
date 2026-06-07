import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { loginAdmin } from "../api/authApi";
import { useAuth } from "../store/authStore.jsx";
import { normalizeApiError } from "../utils/helpers";

function extractLoginPayload(response) {
  const payload = response?.data || {};
  const token = payload.token || payload.accessToken || payload.jwt || payload.authToken;
  const admin = payload.admin || payload.user || payload.profile || {
    email: payload.email,
    name: payload.name,
    role: payload.role,
  };

  return { token, admin };
}

function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isReady, login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [formValues, setFormValues] = useState({
    email: "",
    password: "",
    remember: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const allowAuthenticated = location.state?.allowAuthenticated === true;
  const redirectTo = location.state?.from?.pathname || "/dashboard";

  useEffect(() => {
    if (isReady && isAuthenticated && !allowAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [allowAuthenticated, isAuthenticated, isReady, navigate, redirectTo]);

  function handleChange(event) {
    const { name, type, checked, value } = event.target;
    setFormValues((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await loginAdmin({
        email: formValues.email,
        password: formValues.password,
      });
      const { token, admin } = extractLoginPayload(response);

      if (!token) {
        throw {
          response: {
            data: {
              message:
                "Login succeeded but the response did not include a token. Please confirm the backend response shape.",
            },
          },
        };
      }

      login(token, admin);
      navigate(redirectTo, { replace: true });
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7]">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="relative flex min-h-[420px] flex-col justify-between overflow-hidden bg-[linear-gradient(145deg,#020617_0%,#0f172a_32%,#1d4ed8_100%)] p-8 lg:min-h-screen lg:w-1/2 lg:p-12">
          <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-400/20 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-violet-400/20 blur-3xl" />
          <div className="absolute left-1/3 top-1/2 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />

          <div className="absolute inset-0 opacity-10">
            <svg viewBox="0 0 600 800" className="h-full w-full fill-none" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="500" cy="200" rx="300" ry="300" fill="white" />
              <ellipse cx="100" cy="650" rx="250" ry="250" fill="white" />
            </svg>
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/20 bg-white/15 backdrop-blur-md">
                <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M4 16c0 .88.39 1.67 1 2.22V20a1 1 0 001 1h1a1 1 0 001-1v-1h8v1a1 1 0 001 1h1a1 1 0 001-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm9 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zM6 6h12v5H6V6z" />
                </svg>
              </div>
              <span className="flex items-center gap-2 text-lg font-black text-white">
                <svg className="h-4.5 w-4.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M4 16c0 .88.39 1.67 1 2.22V20a1 1 0 001 1h1a1 1 0 001-1v-1h8v1a1 1 0 001 1h1a1 1 0 001-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm9 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zM6 6h12v5H6V6z" />
                </svg>
                <span>Likili Motorways</span>
              </span>
            </div>

            <div className="max-w-xl py-20">
              <div className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-black uppercase tracking-[0.24em] text-sky-100 backdrop-blur">
                Admin command center
              </div>
              <h1 className="mt-6 text-4xl font-extrabold leading-[1.02] tracking-tight text-white lg:text-5xl xl:text-[3.4rem]">
                Precision in motion. Control in one calm workspace.
              </h1>
              <p className="mt-6 max-w-sm text-sm font-medium leading-relaxed text-white/72 lg:text-[15px]">
                Manage your fleet, bookings, routes, schedules, customers, and pricing in one place with the converted React admin dashboard.
              </p>
              <div className="mt-8 grid max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/12 bg-white/10 px-4 py-4 backdrop-blur">
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-sky-100">Faster reviews</p>
                  <p className="mt-2 text-sm text-white/82">See schedules, bookings, and pricing in the same visual system.</p>
                </div>
                <div className="rounded-2xl border border-white/12 bg-white/10 px-4 py-4 backdrop-blur">
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-sky-100">Cleaner updates</p>
                  <p className="mt-2 text-sm text-white/82">Forms and actions stay organized even during heavy admin work.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-10 lg:w-1/2 lg:py-0">
          <div className="w-full max-w-md rounded-[34px] border border-white/70 bg-white/88 p-8 shadow-[0_24px_80px_-40px_rgba(15,23,42,0.4)] backdrop-blur-xl sm:p-10">
            <div className="mb-8">
              <div className="inline-flex rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-sky-700">
                Secure access
              </div>
              <h2 className="mt-4 text-4xl font-extrabold tracking-tight text-gray-900">Welcome Back</h2>
              <p className="mt-2 text-base text-gray-500">
                {allowAuthenticated && isAuthenticated
                  ? "Sign in again to switch or refresh your admin session."
                  : "Login to your admin account to continue."}
              </p>
            </div>

            {error ? (
              <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <p className="font-semibold">{error.message}</p>
                {error.errors?.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {error.errors.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            <form className="space-y-5" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-semibold text-gray-700">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={formValues.email}
                    onChange={handleChange}
                    required
                    placeholder="name@company.com"
                    className="surface-input py-3 pl-11 pr-4"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-semibold text-gray-700">
                    Password
                  </label>
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={formValues.password}
                    onChange={handleChange}
                    required
                    placeholder="Enter your password"
                    className="surface-input py-3 pl-11 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  name="remember"
                  checked={formValues.remember}
                  onChange={handleChange}
                  className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-sm text-gray-600">Remember this device</span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="primary-button w-full py-3.5"
              >
                {isSubmitting ? "Signing In..." : "Login to Dashboard"}
              </button>
            </form>

            <p className="mt-8 text-center text-sm text-gray-500">
              Admin accounts are provisioned by the backend only. No public admin signup is available.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Login;
