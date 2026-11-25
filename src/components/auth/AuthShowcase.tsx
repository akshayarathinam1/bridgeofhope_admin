"use client";

import { HandHeart, HeartHandshake, Image as ImageIcon, Mail, Megaphone, Receipt, RotateCcw, Search, ShieldCheck, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useMediaQuery } from "@/lib/hooks";
import { cn } from "@/lib/utils";

/** Activity the feed card cycles through, newest on top. */
const FEED: { label: string; icon: LucideIcon; tone: string }[] = [
  { label: "Donation received", icon: HandHeart, tone: "bg-orange text-white" },
  { label: "80G receipt sent", icon: Receipt, tone: "bg-white text-navy" },
  { label: "Program updated", icon: Megaphone, tone: "bg-indigo-500 text-white" },
  { label: "New enquiry", icon: Mail, tone: "bg-orange text-white" },
  { label: "Refund confirmed", icon: RotateCcw, tone: "bg-white text-navy" },
];

const SLIDES = [
  { title: "Five areas. One promise.", body: "Education, orphanage care, elder care, medical help and social service, all kept up to date." },
  { title: "Every gift, receipted.", body: "80G receipts are created as soon as a payment is captured, and can be resent in a click." },
  { title: "Refunds, kept in step.", body: "Refunds are made in Razorpay. Donations and totals update as soon as Razorpay confirms them." },
];

const FEED_EVERY = 3200;
const SLIDE_EVERY = 6000;

/**
 * Left half of the sign-in card: a tilted stack of activity cards that floats and keeps adding
 * rows, a few bobbing icons, and a caption carousel. Holds still under reduced motion. Hidden on
 * phones, where the form takes the whole screen.
 */
export function AuthShowcase() {
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [tick, setTick] = useState(FEED.length);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setTick((n) => n + 1), FEED_EVERY);
    return () => clearInterval(t);
  }, [still]);

  useEffect(() => {
    if (still || paused) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), SLIDE_EVERY);
    return () => clearInterval(t);
  }, [still, paused]);

  // Four rows in a box three rows tall: the new one grows in on top and pushes the oldest out.
  const rows = [0, 1, 2, 3].map((back) => tick - back);
  const caption = SLIDES[slide];

  return (
    <section
      aria-label="About the admin console"
      className="relative hidden flex-col overflow-hidden rounded-r-[72px] bg-linear-to-b from-[#1d2457] via-navy-dark to-[#111538] p-12 text-white shadow-[12px_0_40px_-16px_rgb(34_42_89/0.35)] lg:flex xl:p-16"
    >
      {/* Backdrop: a faint dot grid and a slow orange glow. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] bg-size-[22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" aria-hidden />
      <div className="pointer-events-none absolute -bottom-40 -right-32 size-[460px] rounded-full bg-orange/45 blur-[100px] motion-safe:animate-glow" aria-hidden />

      <div className="relative flex flex-1 items-center justify-center py-8" aria-hidden>
        <div className="relative motion-safe:animate-float">
          <div className="perspective-[1100px]">
            <div className="w-[300px] space-y-3 transform-3d rotate-x-[10deg] -rotate-y-[14deg] -rotate-z-[4deg]">
              <GlassCard className="ml-8 flex h-12 items-center gap-3 px-3">
                <Search className="size-4 text-white/50" />
                <Shimmer className="w-44" />
              </GlassCard>

              <GlassCard className="p-2.5">
                <div className="h-[156px] overflow-hidden">
                  {rows.map((seq, i) => {
                    const item = FEED[seq % FEED.length];
                    return (
                      <div key={seq} className={cn("overflow-hidden pb-2", i === 0 && "motion-safe:animate-feed-in")}>
                        <div className="flex h-11 items-center gap-3 rounded-xl bg-white/[0.07] px-3 ring-1 ring-white/[0.06]">
                          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", item.tone)}>
                            <item.icon className="size-3.5" />
                          </span>
                          <span className="whitespace-nowrap text-[13px] font-medium text-white/90">{item.label}</span>
                          <Shimmer className="ml-auto w-16" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </div>
          </div>

          <Bubble className="-left-16 top-24 size-11 bg-white text-navy shadow-xl shadow-black/30" delay="0s">
            <ImageIcon className="size-4" />
          </Bubble>
          <Bubble className="-left-7 top-44 size-8 bg-white/10 text-white/80 ring-1 ring-white/20 backdrop-blur" delay="1.1s">
            <Mail className="size-3.5" />
          </Bubble>
          <Bubble className="-right-6 -top-8 size-10 rounded-xl bg-orange text-white shadow-xl shadow-orange/40" delay="0.6s" ping>
            <HeartHandshake className="size-4" />
          </Bubble>
          <Bubble className="-bottom-10 -right-10 size-12 bg-navy-dark text-orange ring-2 ring-orange/50 shadow-xl shadow-black/40" delay="1.8s">
            <ShieldCheck className="size-5" />
          </Bubble>
        </div>
      </div>

      <div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
        <div key={slide} className="min-h-28 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500">
          <h2 className="text-[30px] font-semibold leading-tight tracking-tight">{caption.title}</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/65">{caption.body}</p>
        </div>
        <div className="mt-6 flex justify-center gap-2">
          {SLIDES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setSlide(i)}
              aria-label={`Show "${s.title}"`}
              aria-current={i === slide ? "true" : undefined}
              className={cn(
                "h-1.5 rounded-full outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2 focus-visible:ring-offset-navy-dark",
                i === slide ? "w-7 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60",
              )}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function GlassCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-2xl border border-white/10 bg-white/[0.06] shadow-[0_24px_50px_-20px_rgb(0_0_0/0.65)] backdrop-blur-md", className)}>
      {children}
    </div>
  );
}

/** A placeholder line with a light sweeping across it. */
function Shimmer({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "block h-1.5 rounded-full bg-[linear-gradient(90deg,rgb(255_255_255/0.1)_20%,rgb(255_255_255/0.4)_50%,rgb(255_255_255/0.1)_80%)] bg-size-[200%_100%] motion-safe:animate-shimmer",
        className,
      )}
    />
  );
}

/** A round icon that drifts on its own beat; `ping` adds an expanding ring. */
function Bubble({ className, delay, ping, children }: { className?: string; delay: string; ping?: boolean; children: ReactNode }) {
  return (
    <span className={cn("absolute flex items-center justify-center rounded-full motion-safe:animate-bob", className)} style={{ animationDelay: delay }}>
      {ping && <span className="absolute inset-0 rounded-[inherit] bg-orange/60 motion-safe:animate-ping" />}
      <span className="relative">{children}</span>
    </span>
  );
}
