function EmptyState({
  title = "No data found",
  description = "There is nothing to show here yet.",
  actionLabel,
  action,
}) {
  return (
    <div className="glass-panel border-dashed px-6 py-12 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-slate-950 text-white shadow-[0_20px_40px_-22px_rgba(15,23,42,0.85)]">
        <span className="text-xl font-black">0</span>
      </div>
      <h3 className="mt-5 text-xl font-black text-slate-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">{description}</p>
      {action && actionLabel ? (
        <button
          type="button"
          onClick={action}
          className="primary-button mt-6"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export default EmptyState;
