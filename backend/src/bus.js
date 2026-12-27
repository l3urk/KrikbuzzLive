import { createClient } from "redis";
import { randomUUID } from "node:crypto";
export async function bridge(url, hub) {
  const channel = "krik:demo:v1",
    sender = randomUUID();
  const pub = createClient({
    url,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 3000,
      reconnectStrategy: (n) => Math.min(10000, 500 * (n + 1)),
    },
  });
  const sub = pub.duplicate();
  const seen = new Set();
  for (const connection of [pub, sub])
    connection.on("error", (e) => console.warn("Redis connection", e.code));
  await Promise.all([pub.connect(), sub.connect()]);
  await sub.subscribe(channel, (raw) => {
    try {
      const msg = JSON.parse(raw);
      if (msg.sender === sender || !msg.id || seen.has(msg.id)) return;
      seen.add(msg.id);
      if (seen.size > 1000) seen.delete(seen.values().next().value);
      hub.local(msg);
    } catch {
      console.warn("Invalid Redis event");
    }
  });
  hub.link(async (row) => {
    if (!pub.isReady) throw Error("Redis offline");
    await pub.publish(channel, JSON.stringify({ ...row, sender }));
  });
  return () => {
    hub.link(null);
    sub.destroy();
    pub.destroy();
  };
}
