import "server-only";
import { z } from "zod";

const schema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  LINK_SECRET: z.string().min(32, "LINK_SECRET mora imati bar 32 znaka."),
  APP_URL: z.url().default("http://localhost:3000"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(
      `Nedostaju ili nisu ispravne promenljive okruženja: ${fields}. Vidi .env.example.`,
    );
  }
  cached = { ...parsed.data, APP_URL: parsed.data.APP_URL.replace(/\/$/, "") };
  return cached;
}
