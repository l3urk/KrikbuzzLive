// PushManager expects uncompressed VAPID elliptic-curve bytes. Convert
// URL-safe base64 so Chromium, Firefox and Safari receive the same input.
export function vapidBytes(key) {
  if (typeof key !== "string") throw Error("Missing notification key");
  const raw = atob(
    key
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(key.length / 4) * 4, "="),
  );
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  if (bytes.length !== 65 || bytes[0] !== 4)
    throw Error("Invalid notification key");
  return bytes;
}
