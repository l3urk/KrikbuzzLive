import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { api, host } from "./client.js";
import { vapidBytes } from "./push.js";
export function Alerts({ session, login, cycle }) {
  const [active, set] = useState(() => localStorage.getItem("wicket-alerts"));
  const [err, error] = useState(""),
    [busy, wait] = useState(false);
  const supported =
    "PushManager" in window &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    import.meta.env.PROD;
  useEffect(() => {
    if (!supported || !active) return;
    let mounted = true;
    navigator.serviceWorker.ready
      .then((worker) => worker.pushManager.getSubscription())
      .then((sub) => {
        if (mounted && (!sub || Notification.permission !== "granted")) {
          localStorage.removeItem("wicket-alerts");
          set(null);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [supported, active]);
  if (!supported) return null;
  const enabled = active === cycle;
  async function change() {
    if (!enabled && !session) return login();
    wait(true);
    error("");
    try {
      if (
        !enabled &&
        Notification.permission !== "granted" &&
        (await Notification.requestPermission()) !== "granted"
      ) {
        error(
          "Notification permission was not granted. You can change it in browser settings.",
        );
        return;
      }
      const worker = await navigator.serviceWorker.ready;
      let sub = await worker.pushManager.getSubscription();
      if (enabled) {
        if (sub) {
          const endpoint = sub.endpoint;
          await sub.unsubscribe();
          if (session)
            await fetch(host + "/api/matches/demo/alerts", {
              method: "DELETE",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + session.token,
              },
              body: JSON.stringify({ endpoint }),
            }).catch(() => {});
        }
        localStorage.removeItem("wicket-alerts");
        set(null);
      } else {
        const { key } = await api("/alerts");
        if (!sub)
          sub = await worker.pushManager.subscribe({
            applicationServerKey: vapidBytes(key),
            userVisibleOnly: true,
          });
        const r = await api("/alerts", sub.toJSON(), session.token);
        localStorage.setItem("wicket-alerts", r.cycle);
        set(r.cycle);
      }
    } catch {
      error("Check notification permissions or try a supported browser.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="alerts">
      <button disabled={busy} onClick={change}>
        {enabled ? <BellOff /> : <Bell />}
        {enabled ? "Turn off wicket alerts" : "Get wicket alerts this match"}
      </button>
      {err && <small role="alert">{err}</small>}
    </div>
  );
}
