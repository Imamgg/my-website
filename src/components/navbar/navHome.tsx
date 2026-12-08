"use client";

import gsap from "gsap";
import { Code2 } from "lucide-react";
import { useIsomorphicLayoutEffect } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { GlassButton } from "@/components/liquid-glass";

export default function NavHome() {
  const el = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (prefersReducedMotion()) {
      gsap.set(el.current, { x: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: 0.2 });
      tl.to(el.current, { x: 0, duration: 0.6, ease: "expo.out" }, 0);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={el}
      className="pointer-events-auto fixed left-4 top-4 md:left-6 md:top-6 translate-x-[calc(-15rem-2.5vw)] z-50"
    >
      <GlassButton
        asChild
        material="clear"
        pull={false}
        className="h-auto rounded-2xl px-4 py-2.5"
      >
        <Link href="/" className="group inline-flex items-center gap-x-2.5">
          <Code2 className="h-6 w-6 text-brand transition-transform duration-300 ease-in-out group-hover:rotate-[16deg]" />
          <div className="text-left">
            <p className="text-xs font-bold uppercase tracking-wide group-hover:text-brand transition-colors duration-300 leading-none">
              Coding with
            </p>
            <p className="text-[11px] font-medium opacity-75 group-hover:text-brand transition-colors duration-300 mt-0.5">
              Imamgg
            </p>
          </div>
        </Link>
      </GlassButton>
    </div>
  );
}
