"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import React, { useEffect, useRef } from "react";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
} from "@/lib/gsap-setup";

/**
 * Provides smooth Lenis window scrolling synchronized with GSAP ScrollTrigger across routes,
 * while preserving native scroll in nested containers and respecting reduced-motion settings.
 */
export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prevPathnameRef = useRef<string>(pathname);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    ensureGsapRegistered();
    if (prefersReducedMotion()) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
      prevent: (node) =>
        Boolean(
          node instanceof Element &&
            node.closest("[data-lenis-prevent], .maplibregl-map")
        ),
    });

    lenisRef.current = lenis;

    const onScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const onAnchorClick = (ev: MouseEvent) => {
      const target = ev.target as Element | null;
      const anchor = target?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const id = anchor.getAttribute("href");
      if (!id || id.length <= 1) return;
      const dest = document.querySelector(id);
      if (dest instanceof HTMLElement) {
        ev.preventDefault();
        lenis.scrollTo(dest, { duration: 1.1 });
      }
    };
    document.addEventListener("click", onAnchorClick);

    return () => {
      document.removeEventListener("click", onAnchorClick);
      gsap.ticker.remove(tick);
      lenis.off("scroll", onScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    ensureGsapRegistered();
    const lenis = lenisRef.current;

    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (lenis && typeof window !== "undefined" && !window.location.hash) {
        lenis.scrollTo(0, { immediate: true });
      }
    }

    const frame = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  return <>{children}</>;
}
