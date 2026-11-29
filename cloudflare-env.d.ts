declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    ASSETS: Fetcher;
    AUTH_PROVIDER?: "cloudflare-access" | "pocketbay";
    POCKETBAY_ADMIN_ID?: string;
    POCKETBAY_ALLOWED_ORIGINS?: string;
    CF_ACCESS_TEAM_DOMAIN?: string;
    CF_ACCESS_AUD?: string;
    ADMIN_EMAILS?: string;
  }
}
