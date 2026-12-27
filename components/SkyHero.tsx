"use client";

import { skyAt, type Sky } from "@/lib/sky";
import { GOTHENBURG, formatCountdown, formatDate, formatTime, nextPrayer } from "@/lib/prayer-times";

// Where the horizon lies in the sky's own field, and how far up the sun can go.
const HORIZON = 74;
const REACH = 58;

/** Fixed stars, so the night sky is the same each time you look. */
const STARS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 75.4878 + 7) % 100, y: (i * 56.984 + 5) % 72, r: 1 + ((i * 7) % 3) * 0.6 }));

/**
 * The front page's picture: the sky over Gothenburg as it is right now, with
 * the sun or moon where it stands, the next prayer, and the day's times on the
 * ground below. The sun and moon have a field of their own, under the words on
 * a phone and beside them on a wider screen, so they never pass behind text; the land stands in front of them.
 */
export default function SkyHero({ now, children }: { now: Date | null; children?: React.ReactNode }) {
  const sky = now ? skyAt(now) : null;
  const np = now ? nextPrayer(now) : null;
  return (
    <section
      aria-label="Next prayer"
      className="relative isolate flex min-h-[27rem] flex-col overflow-hidden rounded-3xl bg-emerald-dark text-white shadow-soft"
    >
      <div className="relative flex flex-1 flex-col md:flex-row" style={{ background: sky ? `linear-gradient(${sky.top}, ${sky.top} 25%, ${sky.bottom})` : undefined }}>
        {sky && <Stars sky={sky} />}
        <div className="relative z-10 px-5 pt-5 sm:px-8 sm:pt-7 md:max-w-[60%] md:shrink-0 md:pb-40" style={{ textShadow: "0 1px 12px rgb(0 0 0 / 0.35)" }}>
          <p className="text-sm font-bold text-white/90">
            {GOTHENBURG.name}
            {now ? `, ${formatDate(now)}` : ""}
          </p>
          {np ? (
            <>
              <p className="mt-4 text-base font-bold text-white/90">Next prayer{np.tomorrow ? ", tomorrow" : ""}</p>
              <p className="flex flex-wrap items-baseline gap-x-4 text-[clamp(2.4rem,6vw,4rem)] font-extrabold leading-[1.1] tracking-tight">
                {np.slot.label} <span className="tabular-nums">{formatTime(np.slot.time)}</span>
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-[#f3dfae]">in {formatCountdown(np.msUntil)}</p>
            </>
          ) : (
            <div className="h-[8.5rem]" />
          )}
        </div>
        <div className="relative min-h-[13rem] flex-1">{sky && <Heavens sky={sky} />}</div>
        {sky && <Skyline />}
      </div>
      <div className="relative bg-emerald-dark px-3 pb-4 sm:px-6">
        <ol className="grid grid-cols-3 min-[360px]:grid-cols-6">
          {(sky?.points ?? []).map((p) => {
            const next = !np?.tomorrow && p.key === np?.slot.key;
            return (
              <li key={p.key} aria-current={next ? "time" : undefined} className={`rounded-2xl px-0.5 py-2 text-center ${next ? "bg-gold text-[#2b2008]" : p.passed ? "text-white/70" : "text-white"}`}>
                <span className="block text-[13px] font-bold sm:text-sm">{p.label}</span>
                <span className="block text-base font-extrabold tabular-nums sm:text-xl">{p.time}</span>
              </li>
            );
          })}
          {!sky && <li className="h-[3.6rem]" />}
        </ol>
        {children}
      </div>
    </section>
  );
}

function Stars({ sky }: { sky: Sky }) {
  if (sky.starry === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0" style={{ opacity: sky.starry }} aria-hidden>
      {STARS.map((s, i) => (
        <span key={i} className="absolute rounded-full bg-white" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.r, height: s.r, opacity: 0.35 + (i % 4) * 0.15 }} />
      ))}
    </div>
  );
}

/** The sun's path today, and the sun or the moon where it stands. */
function Heavens({ sky }: { sky: Sky }) {
  const y = (h: number) => HORIZON - h * REACH;
  const line = sky.path.map(([x, h], i) => `${i ? "L" : "M"}${(x * 100).toFixed(2)} ${y(h).toFixed(2)}`).join("");
  // At night the moon crosses from sunset to sunrise in the sun's stead.
  const moon = Math.min(0.72, Math.abs(sky.height) * 0.75 + 0.22);
  return (
    <div className="pointer-events-none absolute inset-0" data-heavens aria-hidden>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d={line} fill="none" stroke="#f3dfae" strokeOpacity={sky.day ? 0.6 : 0.28} strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="absolute h-11 w-11 rounded-full transition-[left,top] duration-1000 motion-reduce:transition-none"
        style={{
          left: `clamp(2.25rem, ${sky.x * 100}%, calc(100% - 2.25rem))`,
          top: `max(2.25rem, ${y(sky.day ? sky.height : moon)}%)`,
          ...(sky.day
            ? { background: "#ffe6a3", boxShadow: "0 0 0 10px rgb(255 230 163 / 0.18), 0 0 60px 18px rgb(255 214 130 / 0.45)", transform: "translate(-50%, -50%)" }
            : { boxShadow: "inset -11px -5px 0 0 #f4ead0", transform: "translate(-50%, -50%) rotate(-12deg)" }),
        }}
      />
    </div>
  );
}

/** Hills and a mosque against the sky, in the green of the ground below. The
 *  hills stretch with the screen, the mosque keeps its shape. */
function Skyline() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <svg viewBox="0 0 1200 70" preserveAspectRatio="none" className="absolute -inset-x-px -bottom-px h-[5rem] w-[calc(100%+2px)]">
        <path d="M0 28C140 0 260 6 390 20s230 22 360 4 250-34 450-12v58H0z" fill="#1d5546" />
        <path d="M0 48c170-22 330-10 500-6s360-10 700-18v46H0z" fill="#0f3a2f" />
      </svg>
      <svg viewBox="0 0 232 130" className="absolute bottom-0 right-[6%] h-[7.5rem] sm:h-[9rem]">
        <g fill="#0f3a2f">
          <path d="M48 130V88h32c-9-9-14-18-14-29 0-22 27-32 50-47 23 15 50 25 50 47 0 11-5 20-14 29h32v42z" />
          <path d="M8 130V46H3v-6h5V24l9-16 9 16v16h5v6h-5v84zM206 130V46h-5v-6h5V24l9-16 9 16v16h5v6h-5v84z" />
          <path d="M115.200 14V6h1.600v8z" />
          <path d="M119 1.200a4 4 0 1 0 0 5.600 3.200 3.200 0 1 1 0-5.600z" />
        </g>
        <path d="M105 116v-12a11 11 0 0 1 22 0v12zM64 116v-9a6 6 0 0 1 12 0v9zM156 116v-9a6 6 0 0 1 12 0v9z" fill="#f3d58a" opacity="0.9" />
      </svg>
    </div>
  );
}
