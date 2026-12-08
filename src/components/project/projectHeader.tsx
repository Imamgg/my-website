"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, Code } from "lucide-react";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { GlassButton } from "@/components/liquid-glass";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface ProjectHeaderProps {
  showAll: boolean;
  hasMore: boolean;
  totalCount: number;
  onToggleShowAll: () => void;
}

const ProjectHeader = ({
  showAll,
  hasMore,
  totalCount,
  onToggleShowAll,
}: ProjectHeaderProps) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const els = containerRef.current?.querySelectorAll(".proj-header-el");
      if (!els?.length) return;

      gsap.fromTo(
        els,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          stagger: 0.1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 86%",
            once: true,
          },
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="mb-12 md:mb-16">
      <div className="proj-header-el flex items-center gap-2 mb-5">
        <Code size={15} className="text-brand" />
        <span className="text-xs md:text-sm text-muted-foreground font-mono tracking-wider">
          ~/projects
        </span>
      </div>

      <div className="proj-header-el flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground leading-[1.05]">
            My Latest{" "}
            <span className="italic font-semibold text-brand">Projects</span>
          </h2>
          <p className="mt-4 max-w-lg text-sm md:text-base leading-relaxed text-muted-foreground">
            Selected works built with care — from full-stack platforms to
            interactive web applications.
          </p>
        </div>

        {hasMore && (
          <GlassButton
            material="tinted"
            size="lg"
            onClick={onToggleShowAll}
            aria-expanded={showAll}
            className="self-start sm:self-auto bg-neutral-900 text-white dark:bg-white dark:text-neutral-950"
            icon={
              <ArrowRight
                className={`transition-transform duration-300 ${
                  showAll ? "-rotate-90" : ""
                }`}
              />
            }
          >
            {showAll ? "Show Less" : `View All Projects (${totalCount})`}
          </GlassButton>
        )}
      </div>
    </div>
  );
};

export default ProjectHeader;
