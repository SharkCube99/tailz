import appVersion from "@/app-version.json";
import { apkUrl, REPO_URL } from "@/lib/site";

/**
 * Latest Android app version. The app checks this on every launch and resume; any install with a
 * lower versionCode than `minVersionCode` is blocked behind an "Update required" screen.
 *
 * app-version.json is the single source of truth: the Gradle build reads versionCode/versionName
 * from it too. Publish the new APK (GitHub release) BEFORE pushing a bumped app-version.json,
 * or blocked users would download the old APK again.
 */
export function GET() {
  const v = appVersion as { versionCode: number; versionName: string; notes?: string; minVersionCode?: number };
  return Response.json(
    {
      latestVersionCode: v.versionCode,
      latestVersionName: v.versionName,
      // Every release is mandatory unless app-version.json sets a lower minVersionCode.
      minVersionCode: v.minVersionCode ?? v.versionCode,
      notes: v.notes ?? "",
      apkUrl: apkUrl() ?? `${REPO_URL}/releases/latest/download/tailz.apk`,
    },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
  );
}
