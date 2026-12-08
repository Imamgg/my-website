"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import ContactHeader from "./contactHeader";
import ContactForm from "./contactForm";
import { toast } from "sonner";
import {
  Github,
  Linkedin,
  Instagram,
  Twitter,
  Copy,
  Check,
  ArrowUpRight,
  Mail,
} from "lucide-react";
import Link from "next/link";
import { socials, contactEmail, Social } from "@/data/socials";
import { prefersReducedMotion } from "@/lib/reducedMotion";
import { GlassCard } from "@/components/liquid-glass";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface FormData {
  name: string;
  email: string;
  message: string;
}

const socialIconMap: Record<Social["iconName"], React.ReactNode> = {
  github: <Github size={18} />,
  linkedin: <Linkedin size={18} />,
  instagram: <Instagram size={18} />,
  twitter: <Twitter size={18} />,
};

const Contact = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!containerRef.current || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const els = containerRef.current?.querySelectorAll(".contact-animate");

      els?.forEach((el, i) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: "power3.out",
            delay: i * 0.08,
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

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(contactEmail);
    setCopied(true);
    toast.success("Email copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFormSubmit = (data: FormData) => {
    toast.success("Message sent!", {
      description: `Thanks ${data.name}, I'll get back to you soon.`,
      duration: 4000,
    });
  };

  return (
    <section id="contact" className="relative w-full py-20 md:py-28 border-t border-border/50">
      <div
        ref={containerRef}
        className="container mx-auto px-4 md:px-6 max-w-5xl"
      >
        <ContactHeader />

        {/* Connect cards — Liquid Glass email + socials grid */}
        <div className="contact-animate mb-12">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
            {/* Email card */}
            <GlassCard className="col-span-2 md:col-span-1 rounded-2xl p-0 transition-transform duration-300 hover:-translate-y-0.5">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="group w-full h-full p-4 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-xl border border-current/12 flex items-center justify-center text-brand bg-current/[0.05] group-hover:scale-110 transition-transform duration-300">
                    <Mail size={18} />
                  </div>
                  {copied ? (
                    <Check size={14} className="ml-auto text-green-500" />
                  ) : (
                    <Copy
                      size={14}
                      className="ml-auto opacity-45 group-hover:opacity-90 transition-opacity duration-300"
                    />
                  )}
                </div>
                <p className="text-sm font-semibold mb-0.5">Email</p>
                <p className="text-xs opacity-65 font-mono truncate">
                  {contactEmail}
                </p>
              </button>
            </GlassCard>

            {/* Social cards */}
            {socials.map((social) => (
              <GlassCard
                key={social.name}
                className="rounded-2xl p-0 transition-transform duration-300 hover:-translate-y-0.5"
              >
                <Link
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block w-full h-full p-4"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-xl border border-current/12 flex items-center justify-center text-brand bg-current/[0.05] group-hover:scale-110 transition-transform duration-300">
                      {socialIconMap[social.iconName]}
                    </div>
                    <ArrowUpRight
                      size={14}
                      className="ml-auto opacity-45 group-hover:opacity-95 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300"
                    />
                  </div>
                  <p className="text-sm font-semibold mb-0.5">{social.name}</p>
                  <p className="text-xs opacity-65 font-mono truncate">
                    {social.handle}
                  </p>
                </Link>
              </GlassCard>
            ))}
          </div>
        </div>

        {/* Liquid Glass Form Card */}
        <div className="contact-animate">
          <GlassCard className="rounded-[28px] p-6 md:p-8 lg:p-10">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-2 h-2 rounded-full bg-brand" />
              <span className="text-xs font-mono opacity-70 uppercase tracking-widest">
                Send a message
              </span>
            </div>

            <ContactForm onSubmit={handleFormSubmit} />
          </GlassCard>
        </div>
      </div>
    </section>
  );
};

export default Contact;
