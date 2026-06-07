function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  tone = "slate",
}) {
  const toneMap = {
    slate: "border-slate-200 bg-slate-50 text-slate-700",
    sky: "border-sky-200 bg-sky-50 text-sky-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
  };

  return (
    <div className={`rounded-[28px] border border-dashed px-6 py-10 text-center ${toneMap[tone] || toneMap.slate}`}>
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[20px] bg-white text-lg font-black shadow-sm">
        0
      </div>
      <h3 className="mt-4 text-lg font-black text-slate-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">{description}</p>
      {onAction && actionLabel ? (
        <button type="button" onClick={onAction} className="primary-button mt-5">
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export default EmptyState;
