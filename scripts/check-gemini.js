import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const key = process.env.GEMINI_API_KEY;
if (!key) throw Error("Set GEMINI_API_KEY in the backend environment");
try {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models",
    {
      headers: { "x-goog-api-key": key },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok || !(await response.json()).models?.length) {
    console.error("Gemini model listing unavailable. HTTP", response.status);
    process.exitCode = 1;
  } else console.log("Gemini model listing OK. Generation quota untested.");
} catch {
  console.error("Could not reach Gemini");
  process.exitCode = 1;
}
