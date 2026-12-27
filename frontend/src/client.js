import { useEffect, useState } from "react";
export const host = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const base = "/api/matches/demo";
export async function api(path = "", data, token) {
  const r = await fetch(
    host + (path.startsWith("/api/") ? path : base + path),
    {
      cache: "no-store",
      signal: AbortSignal.timeout(18000),
      method: data ? "POST" : "GET",
      headers: {
        ...(data ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    },
  );
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(body.error || "Service unavailable. Try again.");
  return body;
}
export function useMatch() {
  const [summary, recap] = useState(null);
  const [m, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("score") || "null");
    } catch {
      return null;
    }
  });
  const [status, online] = useState(
    navigator.onLine ? (m ? "Saved score" : "Connecting") : "Offline",
  );
  const [balls, feed] = useState([]),
    [messages, chat] = useState([]),
    [board, rank] = useState([]);
  useEffect(() => {
    let last = 0,
      ws,
      stopped = false,
      timer,
      delay = 700,
      cycle,
      connecting = false,
      snapshotPending = null;
    const save = (row) => {
      if (!stopped)
        set((old) => {
          if (old?.seq > row.seq && old.state?.cycleId === row.state?.cycleId)
            return old;
          try {
            localStorage.setItem("score", JSON.stringify(row));
          } catch {
            /* storage disabled */
          }
          return row;
        });
    };
    const retry = () => {
      if (!stopped) {
        online(navigator.onLine ? "Reconnecting" : "Offline");
        clearTimeout(timer);
        if (!navigator.onLine) return;
        timer = setTimeout(
          connect,
          Math.round(delay * (0.75 + Math.random() * 0.5)),
        );
        delay = Math.min(delay * 1.5, 8000);
      }
    };
    const snapshot = () => {
      if (!snapshotPending)
        snapshotPending = api()
          .then(save)
          .catch(() => {})
          .finally(() => {
            snapshotPending = null;
          });
      return snapshotPending;
    };
    async function connect() {
      if (
        stopped ||
        connecting ||
        ws?.readyState === 0 ||
        ws?.readyState === 1 ||
        !navigator.onLine
      )
        return;
      connecting = true;
      try {
        const row = await api();
        if (stopped) return;
        save(row);
        if (!last || last > row.seq) {
          last = Math.max(0, row.seq - 40);
          cycle = row.state?.cycleId;
          const data = await api("/balls?since=" + last);
          feed(data.balls.slice(-80).reverse());
          last = data.balls.at(-1)?.seq ?? last;
        }
        if (stopped) return;
        const u = new URL("/ws", host || location.origin);
        u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
        u.search = "matchId=demo&since=" + last;
        ws = new WebSocket(u);
        ws.onopen = () => {
          delay = 700;
          online("Live");
          snapshot();
          api("/summary")
            .then((r) => recap(r.summary))
            .catch(() => {});
          api("/chat")
            .then((r) =>
              chat((old) =>
                Array.from(
                  new Map(
                    [...r.messages, ...old].map((v) => [v.id, v]),
                  ).values(),
                ).slice(-60),
              ),
            )
            .catch(() => {});
          api("/leaderboard")
            .then((r) => rank(r.leaderboard))
            .catch(() => {});
        };
        ws.onclose = retry;
        ws.onmessage = (msg) => {
          const e = JSON.parse(msg.data);
          if (e.type === "ball") {
            if (e.seq <= last) return;
            if (e.seq !== last + 1) {
              ws.close();
              return;
            }
            last = e.seq;
            if (cycle !== e.cycleId) {
              cycle = e.cycleId;
              rank([]);
            }
            feed((rows) => [e, ...rows].slice(0, 80));
            if (e.state) {
              save({ id: "demo", seq: e.seq, state: e.state });
            } else
              set((prev) =>
                prev && prev.seq < e.seq
                  ? {
                      ...prev,
                      seq: e.seq,
                      state: {
                        ...prev.state,
                        ...e,
                        started: !e.endOver,
                        legal:
                          Math.floor(Number(e.overs)) * 6 +
                          Number(e.overs.split(".")[1]),
                      },
                    }
                  : prev,
              );
            if (!e.state && !e.generated) snapshot();
          }
          if (e.type === "commentary")
            feed((rows) =>
              rows.map((b) =>
                b.seq === e.seq
                  ? { ...b, line: e.line, generated: true, reused: !!e.reused }
                  : b,
              ),
            );
          if (e.type === "summary") recap(e);
          if (e.type === "chat")
            chat((rows) =>
              rows.some((r) => r.id === e.id) ? rows : [...rows, e].slice(-60),
            );
          if (e.type === "leaderboard_update") rank(e.leaderboard);
        };
      } catch {
        retry();
      } finally {
        connecting = false;
      }
    }
    connect();
    const resume = () => {
      if (ws?.readyState === 1) ws.close();
      else if (!ws || ws.readyState === 3) {
        clearTimeout(timer);
        connect();
      }
    };
    const offline = () => {
      online("Offline");
      ws?.close();
    };
    window.addEventListener("online", resume);
    window.addEventListener("offline", offline);
    return () => {
      stopped = true;
      clearTimeout(timer);
      ws?.close();
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", offline);
    };
  }, []);
  return { m, status, balls, messages, board, summary };
}
