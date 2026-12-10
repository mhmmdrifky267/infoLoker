export interface SupabasePublicConfig {
  readonly url: string;
  readonly publishableKey: string;
}

export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    return null;
  }

  const parsedUrl = new URL(url);
  if (
    parsedUrl.protocol !== "https:" &&
    !(parsedUrl.protocol === "http:" && parsedUrl.hostname === "localhost")
  ) {
    throw new Error("Supabase URL harus menggunakan HTTPS, kecuali localhost.");
  }

  return { url: parsedUrl.origin, publishableKey };
}

export function getSiteUrl(): string {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const parsedUrl = new URL(configuredUrl);

  if (
    parsedUrl.protocol !== "https:" &&
    !(parsedUrl.protocol === "http:" && parsedUrl.hostname === "localhost")
  ) {
    throw new Error("NEXT_PUBLIC_SITE_URL harus menggunakan HTTPS, kecuali localhost.");
  }

  return parsedUrl.origin;
}
