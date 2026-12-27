import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import { Radio, RefreshCw, Activity } from "lucide-react";
import "./style.css";
function App() {
  const [status, set] = useState("Checking connection");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    let active = true;
    set("Checking connection");
    fetch("/api/health", { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok || (await r.json()).status !== "ok") throw Error();
        if (active) set("API connected");
      })
      .catch(() => {
        if (active) set("API unavailable");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  return (
    <main className="mx-auto max-w-5xl px-5 sm:px-10">
      <header className="flex items-center gap-2 py-7 font-bold text-xl">
        <Radio color="#c6ff64" />
        Krikbuzz <span className="text-[#c6ff64]">Live</span>
      </header>
      <section className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-[#103e34] p-7 sm:p-14">
        <svg
          viewBox="0 0 400 400"
          aria-hidden="true"
          className="absolute -z-10 w-96 -right-44 -bottom-44 sm:-right-16 sm:-bottom-20 rotate-30"
        >
          <g stroke="#a2dfad" strokeOpacity=".33" fill="#155144">
            <circle cx="200" cy="200" r="190" />
            <circle cx="200" cy="200" r="152" strokeDasharray="5 6" />
            <rect x="115" y="64" width="170" height="272" rx="85" />
            <path fill="#71996a" d="M177 125h46v150h-46z" />
            <path stroke="white" d="M166 142h68M166 258h68" />
          </g>
          <circle cx="290" cy="100" r="13" fill="#c6ff64" />
        </svg>
        <p className="text-xs tracking-[.2em] font-bold text-[#c6ff64]">
          T20 &nbsp; / &nbsp; DEMO
        </p>
        <h1 className="mt-8 text-5xl sm:text-7xl font-bold tracking-tight">
          Match centre
        </h1>
        <p className="mt-4 max-w-xs text-emerald-50/85">
          The simulator is in development. Scores will appear here after the
          first ball.
        </p>
        <div className="mt-16 flex items-center gap-3 flex-wrap">
          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full bg-black/35 px-4 py-2 text-sm"
          >
            <Activity size={16} />
            {status}
          </span>
          <button
            onClick={() => retry(attempt + 1)}
            className="flex items-center gap-2 text-sm p-2 cursor-pointer hover:underline"
          >
            <RefreshCw size={14} />
            Check again
          </button>
        </div>
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
