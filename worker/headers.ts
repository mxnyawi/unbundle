/**
 * What a page may load: our own files, and nothing else. The one inline
 * script in index.html is allowed by its hash (a test keeps the two in step);
 * the catalogue JSON in the page is data, not script, so it needs none.
 */
export const INLINE_SCRIPT_HASH = "sha256-yNUEzXDeJ6k1LVmnVpaRuwI//GFW4GU/ai+GIJ7Kv50=";
export const SECURITY_HEADERS: Record<string, string> = {
  "content-security-policy": [
    "default-src 'self'",
    `script-src 'self' '${INLINE_SCRIPT_HASH}'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    // Who may put this site in a frame: itself, and menyawi.com, the owner's
    // portfolio. That is the only outside site allowed to frame unbundle.
    "frame-ancestors 'self' https://menyawi.com https://www.menyawi.com",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; "),
  // The site has no plain http address (movedTo in worker/index.ts).
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
  // A share link holds the sender's plans: never send the path to another site.
  "referrer-policy": "strict-origin",
};
