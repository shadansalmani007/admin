import { ArrowRightLeft, CheckCircle2, MoveRight, Route as RouteIcon, Clock3 } from "lucide-react";

const TRIP_TYPES = [
  {
    value: "oneWay",
    title: "One-way trip",
    description: "Bus goes from source to destination only.",
    summary: "You will set up 1 route and 1 schedule.",
    routeLine: "Going route only",
    scheduleLine: "Going schedule only",
    icon: MoveRight,
  },
  {
    value: "roundTrip",
    title: "Round trip / Return trip",
    description: "Bus goes from source to destination and also comes back.",
    summary: "You will set up 2 routes and 2 schedules.",
    routeLine: "Going route + return route",
    scheduleLine: "Going schedule + return schedule",
    icon: ArrowRightLeft,
  },
];

function SetupTypeStep({ tripType, onChange }) {
  const selectedOption =
    TRIP_TYPES.find((option) => option.value === tripType) || TRIP_TYPES[0];

  return (
    <div className="glass-panel p-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-black text-slate-950">Step 1: What kind of trip do you want to set up?</h2>
        <p className="mt-2 text-sm text-slate-500">
          Start here first. Choose the trip type, and we will only show the route and schedule steps needed for that choice.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {TRIP_TYPES.map((option) => {
          const Icon = option.icon;
          const isActive = tripType === option.value;

          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              className={`rounded-[30px] border p-6 text-left transition ${
                isActive
                  ? "border-emerald-300 bg-emerald-50 shadow-sm"
                  : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-slate-300"
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`rounded-[22px] p-3 ${
                    isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-950">{option.title}</h3>
                  <p className="mt-2 text-sm text-slate-500">{option.description}</p>
                  <p className="mt-3 text-sm font-semibold text-slate-700">{option.summary}</p>
                  <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                    {isActive ? "Selected" : "Tap to choose"}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-[30px] border border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Simple setup path</p>
        <h3 className="mt-3 text-xl font-black text-slate-950">{selectedOption.title}</h3>
        <p className="mt-2 text-sm text-slate-600">{selectedOption.description}</p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-[24px] border border-white/70 bg-white p-4 shadow-sm">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              First
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-800">Choose the trip type</p>
          </div>

          <div className="rounded-[24px] border border-white/70 bg-white p-4 shadow-sm">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
              <RouteIcon className="h-3.5 w-3.5" />
              Route setup
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-800">{selectedOption.routeLine}</p>
          </div>

          <div className="rounded-[24px] border border-white/70 bg-white p-4 shadow-sm">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
              <Clock3 className="h-3.5 w-3.5" />
              Schedule setup
            </p>
            <p className="mt-2 text-sm font-semibold text-slate-800">{selectedOption.scheduleLine}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SetupTypeStep;
