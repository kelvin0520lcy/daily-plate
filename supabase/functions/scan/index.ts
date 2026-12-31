import { handle, type Config } from "./gateway.ts";
const env = (name: string) => Deno.env.get(name) ?? "";
function config(): Config | null {
  if (env("PLATE_SCAN_ENABLED") === "false") return null;
  try {
    if (!env("OPENAI_API_KEY")) {
      console.warn("Scan provider unconfigured");
      return null;
    }
    const url = env("SUPABASE_URL"),
      key = JSON.parse(env("SUPABASE_SECRET_KEYS")).default,
      publicKey = JSON.parse(env("SUPABASE_PUBLISHABLE_KEYS")).default;
    // OpenAI publishes no dated snapshot for this model. The provider call
    // still rejects any reply that names a different one.
    const model = "gpt-6.1-terra",
      token = env("OPENAI_API_KEY");
    const maxInput = 8192,
      inRate = 1,
      outRate = 5;
    if (
      !url ||
      !key ||
      !publicKey ||
      !token ||
      !Number.isSafeInteger(maxInput) ||
      ![maxInput, inRate, outRate].every((n) => Number.isFinite(n) && n > 0)
    )
      return null;
    return {
      url,
      key,
      publicKey,
      model,
      effort: "low",
      token,
      maxInput,
      inRate,
      outRate,
    };
  } catch {
    console.warn("Scan backend configuration missing");
    return null;
  }
}
declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void };
Deno.serve((req) => {
  const reply = handle(req, config());
  // Lets the cost settle when the phone has already hung up.
  EdgeRuntime.waitUntil(reply);
  return reply;
});
