import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface SupabasePublicConfig {
  url: string;
  key: string;
}

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return "";
  return raw.trim().replace(/^['"]+|['"]+$/g, "").trim();
}

export function normalizeSupabaseConfig(
  urlRaw: string | undefined,
  keyRaw: string | undefined
): SupabasePublicConfig | null {
  const url = cleanEnvValue(urlRaw);
  const key = cleanEnvValue(keyRaw);
  if (!url || !key) return null;
  if (!/^https?:\/\//i.test(url)) return null;
  // Never allow a secret/service-role key in browser code
  if (key.startsWith("sb_secret_")) return null;
  return { url, key };
}

export function getClientSupabaseConfig(): SupabasePublicConfig | null {
  return normalizeSupabaseConfig(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

export function isSupabaseConfigured(override?: SupabasePublicConfig | null): boolean {
  if (override !== undefined) {
    return Boolean(override && normalizeSupabaseConfig(override.url, override.key));
  }
  return Boolean(getClientSupabaseConfig());
}

const clientCache = new Map<string, SupabaseClient>();

export function getSupabaseBrowserClient(
  override?: SupabasePublicConfig | null
): SupabaseClient | null {
  if (typeof window === "undefined") return null;

  const config =
    override !== undefined
      ? override
        ? normalizeSupabaseConfig(override.url, override.key)
        : null
      : getClientSupabaseConfig();

  if (!config) return null;

  const cacheKey = `${config.url}::${config.key.slice(0, 24)}`;
  let client = clientCache.get(cacheKey);
  if (!client) {
    client = createClient(config.url, config.key, {
      realtime: {
        heartbeatIntervalMs: 15000,
        params: {
          eventsPerSecond: 40,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    clientCache.set(cacheKey, client);
  }

  return client;
}
