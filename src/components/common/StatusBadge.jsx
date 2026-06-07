import { getStatusClasses, formatLabel } from "../../utils/helpers";

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] ${getStatusClasses(
        status,
      )}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {formatLabel(String(status || "unknown"))}
    </span>
  );
}

export default StatusBadge;
