function Loader({ label = "Loading..." }) {
  return (
    <div className="glass-panel flex min-h-[280px] flex-col items-center justify-center gap-5 p-10 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-950/95 shadow-[0_20px_45px_-22px_rgba(15,23,42,0.95)]">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-sky-200/30 border-t-sky-300" />
      </div>
      <div>
        <p className="text-base font-bold text-slate-800">{label}</p>
        <p className="mt-1 text-sm text-slate-500">Please wait while we sync the latest admin data.</p>
      </div>
    </div>
  );
}

export default Loader;
