"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Briefcase } from "lucide-react";
import { experiences } from "@/data/experiences";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { GlassCard } from "@/components/liquid-glass";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const Experience = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const progressLineRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);

  const [reachedIndex, setReachedIndex] = useState<number>(-1);
  const lastReachedRef = useRef<number>(-1);

  useEffect(() => {
    if (!timelineRef.current || !progressLineRef.current) return;

    if (prefersReducedMotion()) {
      gsap.set(progressLineRef.current, { scaleY: 1 });
      setReachedIndex(experiences.length - 1);
      return;
    }

    const ctx = gsap.context(() => {
      const timeline = timelineRef.current;
      const progressLine = progressLineRef.current;
      if (!timeline || !progressLine) return;

      gsap.fromTo(
        progressLine,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: timeline,
            start: "top 68%",
            end: "bottom 68%",
            scrub: 0.35,
            onUpdate: (self) => {
              const timelineRect = timeline.getBoundingClientRect();
              const lineBottomY =
                timelineRect.top + self.progress * timelineRect.height;

              let highestReached = -1;
              itemRefs.current.forEach((el, idx) => {
                if (!el) return;
                const dotOffset = el.getBoundingClientRect().top + 28;
                if (lineBottomY >= dotOffset - 16) {
                  highestReached = idx;
                }
              });

              if (self.progress > 0.02 && highestReached < 0) {
                highestReached = 0;
              }

              if (highestReached !== lastReachedRef.current) {
                lastReachedRef.current = highestReached;
                setReachedIndex(highestReached);
              }
            },
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="experience"
      ref={sectionRef}
      className="relative w-full py-24 md:py-32 border-t border-border/50 bg-muted/30 dark:bg-background"
    >
      <div className="mx-auto max-w-6xl px-6">
        {/* Header */}
        <div className="mb-16 md:mb-20">
          <div className="flex items-center gap-2 mb-5">
            <Briefcase size={15} className="text-brand" />
            <span className="text-xs md:text-sm text-muted-foreground font-mono tracking-wider">
              ~/experience
            </span>
          </div>

          <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground leading-[1.05]">
            Career{" "}
            <span className="italic font-semibold text-brand">Journey</span>
          </h2>
          <p className="mt-4 max-w-lg text-sm md:text-base leading-relaxed text-muted-foreground">
            Experiences that shaped the way I build, mentor, and deliver
            technology.
          </p>
        </div>

        {/* Vertical Timeline */}
        <div ref={timelineRef} className="relative max-w-5xl">
          {/* Background Static Rail */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-6 bottom-6 left-[11px] md:left-[251px] w-[2px] rounded-full bg-border/80"
          />

          {/* Scroll-Linked Glowing Blue Progress Rail */}
          <div
            ref={progressLineRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-6 bottom-6 left-[11px] md:left-[251px] w-[2px] origin-top rounded-full bg-gradient-to-b from-brand via-brand to-brand/70 shadow-[0_0_12px_color-mix(in_oklch,var(--brand)_75%,transparent)] will-change-transform"
            style={{ transform: "scaleY(0)" }}
          />

          <ol className="space-y-10 md:space-y-12">
            {experiences.map((exp, idx) => {
              const isReached = idx <= reachedIndex;

              return (
                <li
                  key={`${exp.role}-${exp.date}`}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  className={`relative grid grid-cols-[24px_1fr] md:grid-cols-[200px_24px_1fr] gap-x-5 md:gap-x-10 items-start transition-opacity duration-500 ${
                    isReached ? "opacity-100" : "opacity-45"
                  }`}
                >
                  {/* Desktop Left Column: Date */}
                  <div className="hidden md:block pt-6 text-right">
                    <span
                      className={`text-xs font-mono uppercase tracking-[0.16em] transition-colors duration-500 ${
                        isReached
                          ? "text-foreground/85"
                          : "text-muted-foreground/70"
                      }`}
                    >
                      {exp.date}
                    </span>
                  </div>

                  {/* Center Column: Node Dot */}
                  <div className="relative flex justify-center pt-6">
                    <span
                      aria-hidden="true"
                      className={`relative z-10 h-3 w-3 rounded-full border-2 transition-all duration-500 ${
                        isReached
                          ? "bg-brand border-brand scale-110 ring-4 ring-brand/20 shadow-[0_0_14px_var(--brand)]"
                          : "bg-background border-border scale-100"
                      }`}
                    />
                  </div>

                  {/* Right Column: Liquid Glass Experience Card */}
                  <GlassCard className="min-w-0 p-5 sm:p-7 rounded-[24px]">
                    {/* Mobile Date */}
                    <span className="mb-2 block text-[11px] font-mono uppercase tracking-[0.16em] opacity-65 md:hidden">
                      {exp.date}
                    </span>

                    <h3 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight">
                      {exp.role}
                    </h3>

                    <p className="mt-1 text-sm sm:text-base font-medium opacity-75">
                      {exp.organization}
                    </p>

                    <p className="mt-3.5 max-w-2xl text-sm sm:text-base leading-relaxed opacity-75">
                      {exp.description}
                    </p>

                    {exp.tags.length > 0 && (
                      <div className="mt-5 flex flex-wrap gap-2">
                        {exp.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-current/12 bg-current/[0.04] px-3 py-1 text-xs font-mono opacity-80"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </GlassCard>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
};

export default Experience;
