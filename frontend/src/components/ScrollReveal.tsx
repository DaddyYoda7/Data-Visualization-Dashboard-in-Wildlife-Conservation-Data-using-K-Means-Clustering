"use client";

import React, { useRef } from "react";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
} from "@/lib/gsap-setup";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  y?: number;
}

/**
 * GSAP ScrollTrigger fade-and-rise reveal wrapper that leaves SSR content visible if JS fails.
 */
export function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
  y = 22,
}: ScrollRevealProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    ensureGsapRegistered();
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from(el, {
        y,
        opacity: 0,
        duration: 0.6,
        delay: delayMs / 1000,
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          once: true,
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, [delayMs, y]);

  return (
    <div ref={containerRef} className={className}>
      {children}
    </div>
  );
}
