import { useEffect } from "react";
import { showToast } from "../../utils/toast";

function ErrorMessage({ message, errors = [], action, actionLabel = "Try Again" }) {
  useEffect(() => {
    const errorSummary = [message, ...errors].filter(Boolean).join(" | ");

    if (!errorSummary) {
      return;
    }

    showToast({
      type: "error",
      title: "Error",
      message,
    });
  }, [errors, message]);

  return (
    <div className="rounded-[28px] border border-rose-200 bg-[linear-gradient(135deg,rgba(255,241,242,0.96),rgba(255,255,255,0.96))] p-5 text-rose-800 shadow-[0_18px_50px_-32px_rgba(225,29,72,0.45)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-black uppercase tracking-[0.18em] text-rose-500">Action required</p>
          <p className="mt-2 text-base font-bold">{message || "Something went wrong."}</p>
          {errors.length > 0 ? (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-rose-700">
              {errors.slice(0, 4).map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : null}
        </div>
        {action ? (
          <button
            type="button"
            onClick={action}
            className="inline-flex items-center justify-center rounded-2xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-rose-700"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default ErrorMessage;
