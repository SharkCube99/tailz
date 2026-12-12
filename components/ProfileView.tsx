import type { Profile, ProfileCall } from "@/lib/types";
import { pct, shortAddr, usdPrice } from "@/lib/format";
import { accountUrl, txUrl } from "@/lib/explorer";
import { CrowdBar } from "./Crowd";

function untilText(iso: string): string {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "settling soon";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `settles in ${h}h ${m}m` : `settles in ${m}m`;
}

export function StatsHeader({ profile, title }: { profile: Profile; title?: string }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-violet-500/20 to-zinc-900 p-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">{title ?? "Alpha Score"}</div>
          <div className="mt-1 text-5xl font-black tabular-nums">{profile.totalPoints}</div>
        </div>
        <a
          href={accountUrl(profile.wallet)}
          target="_blank"
          rel="noreferrer"
          className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs text-white/70"
        >
          {shortAddr(profile.wallet)} ↗
        </a>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Stat label="Win rate" value={profile.winRate === null ? "—" : `${Math.round(profile.winRate * 100)}%`} />
        <Stat label="Streak" value={`${profile.currentStreak}🔥`} />
        <Stat label="W / L" value={`${profile.wins}/${profile.losses}`} />
      </div>
      {profile.bestCall && (
        <div className="mt-3 rounded-2xl bg-white/5 px-3 py-2 text-sm">
          <span className="text-white/50">Best call: </span>
          <span className="font-bold">${profile.bestCall.symbol}</span>{" "}
          <span className={profile.bestCall.direction === "UP" ? "text-emerald-400" : "text-rose-400"}>
            {profile.bestCall.direction === "UP" ? "↑" : "↓"} {pct((profile.bestCall.tokenReturn ?? 0) * 100)} in 24h
          </span>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-black/20 px-2 py-2">
      <div className="text-[11px] uppercase tracking-wide text-white/40">{label}</div>
      <div className="text-lg font-bold tabular-nums">{value}</div>
    </div>
  );
}

const BADGE: Record<string, string> = {
  OPEN: "bg-white/10 text-white/70",
  WIN: "bg-emerald-400/15 text-emerald-300",
  LOSS: "bg-rose-400/15 text-rose-300",
  VOID: "bg-white/10 text-white/50",
  RUGGED: "bg-amber-400/15 text-amber-300",
};

export function CallRow({ call }: { call: ProfileCall }) {
  const label = call.rugged ? "RUGGED" : call.status;
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-3">
      {call.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={call.imageUrl} alt="" className="h-9 w-9 shrink-0 rounded-full bg-zinc-700 object-cover" />
      ) : (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-500/30 text-xs font-bold">
          {call.symbol.slice(0, 2)}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-bold">${call.symbol}</span>
          <span className={`shrink-0 text-xs ${call.direction === "UP" ? "text-emerald-400" : "text-rose-400"}`}>
            {call.direction === "UP" ? "↑ up" : "↓ down"}
          </span>
        </div>
        <div className="text-xs text-white/45">
          {call.status === "OPEN" ? (
            <>
              at {usdPrice(call.priceAtCall)} · {untilText(call.settleAt)}
            </>
          ) : (
            <>
              {call.tokenReturn !== null ? `${pct(call.tokenReturn * 100)} in 24h` : "no price"} ·{" "}
              <a href={txUrl(call.txSignature)} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
                tx ↗
              </a>
            </>
          )}
        </div>
        <CrowdBar s={call.crowd} className="mt-1" />
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${BADGE[label]}`}>{label}</span>
        {call.status === "OPEN" ? (
          <a
            href={txUrl(call.txSignature)}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-white/40 underline-offset-2 hover:underline"
          >
            tx ↗
          </a>
        ) : (
          <span className="text-xs font-bold tabular-nums text-white/70">+{call.points}</span>
        )}
      </div>
    </li>
  );
}

export function CallList({ calls, empty }: { calls: ProfileCall[]; empty: string }) {
  if (calls.length === 0) return <p className="py-8 text-center text-sm text-white/40">{empty}</p>;
  const open = calls.filter((c) => c.status === "OPEN");
  const settled = calls.filter((c) => c.status !== "OPEN");
  return (
    <div className="space-y-5">
      {open.length > 0 && (
        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/40">Open · {open.length}</h2>
          <ul className="space-y-2">
            {open.map((c) => (
              <CallRow key={c.id} call={c} />
            ))}
          </ul>
        </section>
      )}
      {settled.length > 0 && (
        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/40">Settled · {settled.length}</h2>
          <ul className="space-y-2">
            {settled.map((c) => (
              <CallRow key={c.id} call={c} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
