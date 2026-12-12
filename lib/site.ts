/** Absolute base URL of the deployed app (used for OG metadata and share links). */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

/** Public download URL of the Android APK (e.g. a GitHub release asset). Unset until the app ships. */
export function apkUrl(): string | null {
  return process.env.NEXT_PUBLIC_APK_URL?.trim() || null;
}

export const REPO_URL = "https://github.com/SharkCube99/tailz";
