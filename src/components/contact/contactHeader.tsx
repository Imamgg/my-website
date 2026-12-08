"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MapPin, Clock, Mail } from "lucide-react";
import { SparklesText } from "../ui/sparklesText";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import {
  GlassButtonGroup,
  GlassButtonGroupSeparator,
  GlassButtonGroupText,
} from "@/components/liquid-glass";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const ContactHeader = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const els = containerRef.current?.querySelectorAll(".contact-header-el");

      els?.forEach((el, i) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: "power3.out",
            delay: i * 0.1,
            scrollTrigger: {
              trigger: el,
              start: "top 88%",
              toggleActions: "play none none reverse",
            },
          }
        );
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="text-center mb-16 md:mb-20">
      {/* Breadcrumb */}
      <div className="contact-header-el flex items-center justify-center gap-2 mb-6">
        <Mail size={16} className="text-brand" />
        <span className="text-sm text-muted-foreground font-mono tracking-wider">
          ~/contact
        </span>
      </div>

      {/* Big headline */}
      <div className="contact-header-el mb-6">
        <SparklesText
          className="text-[40px] font-bold leading-[0.9em] tracking-tighter sm:text-[50px] md:text-[64px] lg:text-[80px]"
          colors={{ first: "#9E7AFF", second: "#FE8BBB" }}
          sparklesCount={15}
        >
          {`Let's Build Together`}
        </SparklesText>
      </div>

      <p className="contact-header-el text-base md:text-lg leading-relaxed text-muted-foreground max-w-xl mx-auto mb-8">
        Have an idea, a project, or just want to say hi? Drop me a message and
        I&apos;ll get back to you as soon as I can.
      </p>

      {/* Unified Liquid Glass quick-info pill */}
      <div className="contact-header-el flex justify-center">
        <GlassButtonGroup
          material="clear"
          size="md"
          aria-label="Availability and location"
          className="flex-wrap justify-center px-2 py-1"
        >
          <GlassButtonGroupText className="opacity-90 gap-1.5 text-xs sm:text-sm">
            <MapPin size={14} className="text-brand" />
            Indonesia
          </GlassButtonGroupText>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupText className="opacity-90 gap-1.5 text-xs sm:text-sm">
            <Clock size={14} className="text-brand" />
            GMT+7
          </GlassButtonGroupText>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupText className="opacity-90 gap-2 text-xs sm:text-sm">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-50" />
              <span className="relative inline-flex size-2 rounded-full bg-green-500" />
            </span>
            Available for work
          </GlassButtonGroupText>
        </GlassButtonGroup>
      </div>
    </div>
  );
};

export default ContactHeader;
