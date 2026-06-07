import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Save } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createEntity, getEntity, updateEntity } from "../../api/adminApi";
import { extractEntity, normalizeApiError, stripEmptyValues } from "../../utils/helpers";
import Loader from "./Loader";
import ErrorMessage from "./ErrorMessage";

function FieldError({ errors = [] }) {
  if (!errors.length) {
    return null;
  }

  return (
    <ul className="mt-2 space-y-1 text-xs font-medium text-rose-600">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

function Field({ field, value, onChange }) {
  const commonProps = {
    id: field.name,
    name: field.name,
    required: field.required,
    value: value ?? (field.type === "checkbox" ? false : ""),
    onChange,
    placeholder: field.placeholder,
    className: "surface-input",
  };

  if (field.type === "textarea") {
    return <textarea {...commonProps} rows={field.rows || 4} />;
  }

  if (field.type === "select") {
    return (
      <select {...commonProps}>
        <option value="">{field.placeholder || `Select ${field.label}`}</option>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  return (
    <input
      {...commonProps}
      type={field.type || "text"}
      checked={field.type === "checkbox" ? Boolean(value) : undefined}
    />
  );
}

function EntityFormPage({ config }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [formValues, setFormValues] = useState(config.defaultValues);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const title = useMemo(
    () => (isEditMode ? `Edit ${config.singularLabel}` : `Create ${config.singularLabel}`),
    [config.singularLabel, isEditMode],
  );

  useEffect(() => {
    async function loadEntity() {
      if (!isEditMode) {
        return;
      }

      setIsLoading(true);

      try {
        const response = await getEntity(config.apiResource, id);
        const entity = extractEntity(response);
        setFormValues((current) =>
          config.normalizeFormValues
            ? config.normalizeFormValues(entity, current)
            : { ...current, ...entity },
        );
      } catch (nextError) {
        setError(normalizeApiError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadEntity();
  }, [config.apiResource, id, isEditMode]);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    setFormValues((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
    setFieldErrors((current) => {
      if (!current[name]) {
        return current;
      }

      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setFieldErrors({});

    if (config.validateForm) {
      const validationResult = config.validateForm(formValues);

      if (Object.keys(validationResult).length > 0) {
        setFieldErrors(validationResult);
        setError({
          message: "Please fix the highlighted fields before submitting.",
          errors: Object.values(validationResult).flat(),
        });
        setIsSubmitting(false);
        return;
      }
    }

    try {
      const basePayload = config.transformPayload ? config.transformPayload(formValues) : formValues;
      const payload = stripEmptyValues(basePayload);
      const response = isEditMode
        ? await updateEntity(config.apiResource, id, payload)
        : await createEntity(config.apiResource, payload);
      const nextId = extractEntity(response)?._id || extractEntity(response)?.id || id;

      navigate(nextId ? `${config.routeBase}/${nextId}` : config.routeBase, {
        state: {
          notice: response.message || `${config.singularLabel} saved successfully.`,
        },
      });
    } catch (nextError) {
      const normalizedError = normalizeApiError(nextError);
      setError(normalizedError);
      setFieldErrors(normalizedError.fieldErrors || {});
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <Loader label={`Loading ${config.singularLabel.toLowerCase()}...`} />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel text-white">
        <div className="absolute -left-10 top-0 h-40 w-40 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-3xl">
            <span className="section-kicker">{isEditMode ? "Edit workspace" : "Create workspace"}</span>
            <h1 className="mt-5 text-3xl font-black tracking-tight text-white sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm text-sky-100/82 sm:text-base">
              Shape the {config.singularLabel.toLowerCase()} details with a cleaner form experience built for faster admin updates.
            </p>
          </div>
          <Link
            to={config.routeBase}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to={config.routeBase} className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm">
          {config.pluralLabel}
        </div>
      </div>

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      <form onSubmit={handleSubmit} className="glass-panel p-6">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {config.formFields.map((field) => (
            <div key={field.name} className={field.type === "textarea" ? "md:col-span-2" : ""}>
              <label htmlFor={field.name} className="mb-2 block text-sm font-semibold text-slate-700">
                {field.label}
              </label>
              <Field field={field} value={formValues[field.name]} onChange={handleChange} />
              {field.helperText ? <p className="mt-2 text-xs text-slate-400">{field.helperText}</p> : null}
              <FieldError errors={fieldErrors[field.name]} />
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <Link to={config.routeBase} className="secondary-button">
            Cancel
          </Link>
          <button type="submit" disabled={isSubmitting} className="primary-button">
            <Save className="h-4 w-4" />
            {isSubmitting ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default EntityFormPage;
