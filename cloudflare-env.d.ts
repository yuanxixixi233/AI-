declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    EDITOR_SERVICE_TOKEN_SHA256?: string;
    EDITOR_OWNER_EMAIL?: string;
    DEEPSEEK_API_KEY?: string;
    DEEPSEEK_MODEL?: string;
    DEEPSEEK_LOOKUP_MODEL?: string;
  }
}
