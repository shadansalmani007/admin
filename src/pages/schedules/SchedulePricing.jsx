import { useEffect, useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getEntity, updateSchedulePricing } from "../../api/adminApi";
import { extractEntity, normalizeApiError, stripEmptyValues } from "../../utils/helpers";
import { getResourceConfig } from "../../utils/resourceConfigs";
import Loader from "../../components/common/Loader";
import ErrorMessage from "../../components/common/ErrorMessage";

function SchedulePricing() {
  const config = getResourceConfig("schedules");
  const { id } = useParams();
  const navigate = useNavigate();
  const [schedule, setSchedule] = useState(null);
  const [formValues, setFormValues] = useState({
    amount: "",
    direction: "increase",
    reason: "",
    effectiveDate: "",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadSchedule() {
      setIsLoading(true);

      try {
        const response = await getEntity(config.apiResource, id);
        setSchedule(extractEntity(response));
      } catch (nextError) {
        setError(normalizeApiError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadSchedule();
  }, [config.apiResource, id]);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await updateSchedulePricing(id, stripEmptyValues(formValues));
      navigate(`/schedules/${id}`, {
        state: {
          notice: response.message || "Schedule pricing updated successfully.",
        },
      });
    } catch (nextError) {
      setError(normalizeApiError(nextError));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label="Loading schedule pricing..." />;
  }

  if (error) {
    return <ErrorMessage message={error.message} errors={error.errors} />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel text-white">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <span className="section-kicker">Pricing control</span>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-4xl">Schedule Pricing</h1>
            <p className="mt-3 max-w-2xl text-sm text-sky-100/82 sm:text-base">
              Update pricing for {schedule?.title || schedule?.name || "this schedule"} using `PATCH /admin/schedules/:id/pricing`.
            </p>
          </div>
          <Link
            to={`/schedules/${id}`}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/schedules/${id}`} className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm">
          Schedules
        </div>
      </div>

      <form onSubmit={handleSubmit} className="glass-panel p-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {config.pricingFields.map((field) => (
            <div key={field.name} className={field.type === "textarea" ? "md:col-span-2" : ""}>
              <label htmlFor={field.name} className="mb-2 block text-sm font-semibold text-slate-700">
                {field.label}
              </label>
              {field.type === "textarea" ? (
                <textarea
                  id={field.name}
                  name={field.name}
                  rows={field.rows || 4}
                  value={formValues[field.name]}
                  onChange={handleChange}
                  placeholder={field.placeholder}
                  className="surface-input"
                />
              ) : field.type === "select" ? (
                <select
                  id={field.name}
                  name={field.name}
                  value={formValues[field.name]}
                  onChange={handleChange}
                  className="surface-input"
                >
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={field.name}
                  name={field.name}
                  type={field.type}
                  value={formValues[field.name]}
                  onChange={handleChange}
                  placeholder={field.placeholder}
                  className="surface-input"
                />
              )}
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link to={`/schedules/${id}`} className="secondary-button">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="primary-button disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {isSubmitting ? "Saving..." : "Update Pricing"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default SchedulePricing;
