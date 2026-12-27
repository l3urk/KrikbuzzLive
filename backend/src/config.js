import { z } from "zod";
export const settings = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_URL: z
    .url({ protocol: /^https?$/ })
    .default("http://localhost:5173"),
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
    .default("info"),
});
