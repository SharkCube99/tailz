import Link from "next/link";
import { apkUrl } from "@/lib/site";

function AndroidIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 fill-current">
      <path d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.14-.52.38.38 0 0 0-.52.14l-1.87 3.23a11.4 11.4 0 0 0-9.82 0L5.22 5.92a.38.38 0 0 0-.52-.14.38.38 0 0 0-.14.52L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 fill-current">
      <path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.62 1.11 8.79.73 1.06 1.6 2.25 2.75 2.2 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.71.71 2.88.69 1.19-.02 1.94-1.08 2.67-2.14.84-1.23 1.19-2.42 1.2-2.48-.03-.01-2.31-.89-2.34-3.54zM14.2 6.13c.61-.74 1.02-1.76.91-2.78-.88.04-1.94.59-2.57 1.32-.56.65-1.06 1.69-.93 2.69.98.08 1.98-.5 2.59-1.23z" />
    </svg>
  );
}

/** Android APK download (live once NEXT_PUBLIC_APK_URL is set), iOS coming soon, and the web version. */
export function DownloadButtons({ centered = false }: { centered?: boolean }) {
  const apk = apkUrl();
  return (
    <div className={`flex flex-col gap-3 ${centered ? "items-center" : "items-center sm:items-start"}`}>
      <div className="flex flex-wrap justify-center gap-3">
        {apk ? (
          <a
            href={apk}
            className="flex items-center gap-3 rounded-2xl bg-white px-5 py-3 text-zinc-950 transition hover:bg-white/90"
          >
            <AndroidIcon />
            <span className="text-left leading-tight">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Download APK</span>
              <span className="block text-lg font-black">Android</span>
            </span>
          </a>
        ) : (
          <div
            aria-disabled
            className="flex cursor-default items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-white/80"
          >
            <AndroidIcon />
            <span className="text-left leading-tight">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/45">APK releasing soon</span>
              <span className="block text-lg font-black">Android</span>
            </span>
          </div>
        )}
        <div
          aria-disabled
          className="flex cursor-default items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-3 text-white/45"
        >
          <AppleIcon />
          <span className="text-left leading-tight">
            <span className="block text-[11px] font-semibold uppercase tracking-wider">Coming soon</span>
            <span className="block text-lg font-black">iOS</span>
          </span>
        </div>
      </div>
      <Link href="/play" className="text-sm font-semibold text-violet-300 underline-offset-4 hover:underline">
        Or play on the web now →
      </Link>
    </div>
  );
}
