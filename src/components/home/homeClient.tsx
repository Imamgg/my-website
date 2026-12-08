"use client";

import Preloader from "@/components/preloader/preloader";
import { useState, useEffect } from "react";
import { useIsomorphicLayoutEffect } from "motion/react";
import Navbar from "@/components/navbar/navbar";
import Hero from "@/components/hero/hero";
import About from "@/components/about/about";
import Project from "@/components/project/project";
import Gallery from "@/components/gallery/gallery";
import Experience from "@/components/experience/experience";
import Contact from "@/components/contact/contact";
import { prefersReducedMotion } from "@/lib/reducedMotion";

export default function HomeClient() {
  const [loadingPreloader, setLoadingPreloader] = useState(true);

  // useLayoutEffect (not useEffect): hides the splash BEFORE the browser
  // paints, so returning from /certificates never flashes the preloader.
  // Server and first client render both show the splash (no hydration
  // mismatch); the layout effect swaps it out before first paint.
  useIsomorphicLayoutEffect(() => {
    if (sessionStorage.getItem("preloaderDone")) {
      setLoadingPreloader(false);
    }
  }, []);

  const handlePreloaderComplete = () => {
    sessionStorage.setItem("preloaderDone", "1");
    setLoadingPreloader(false);
  };

  useEffect(() => {
    if (loadingPreloader) return;

    const target = sessionStorage.getItem("scrollTarget");
    if (target) {
      sessionStorage.removeItem("scrollTarget");
      setTimeout(() => {
        const el = document.querySelector(target);
        if (el) {
          el.scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
          });
        }
      }, 500);
    }
  }, [loadingPreloader]);

  return (
    <>
      {loadingPreloader && <Preloader onComplete={handlePreloaderComplete} />}
      {!loadingPreloader && (
        <div className="h-full w-full bg-background">
          <Navbar />
          <main
            data-scroll-container
            className="relative flex flex-col items-center"
          >
            <Hero />
            <About />
            <Project />
            <Gallery />
            <Experience />
            <Contact />
          </main>
        </div>
      )}
    </>
  );
}
