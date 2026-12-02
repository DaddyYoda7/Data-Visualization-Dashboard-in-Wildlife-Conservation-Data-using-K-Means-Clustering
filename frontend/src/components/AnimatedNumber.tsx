"use client";

import React, { useRef } from "react";
import {
  ensureGsapRegistered,
  gsap,
  prefersReducedMotion,
  useIsomorphicLayoutEffect,
} from "@/lib/gsap-setup";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  useGrouping?: boolean;
  prefix?: string;
  suffix?: string;
  duration?: number;
  scrollTriggered?: boolean;
}

function formatNumber(n: number, decimals: number, useGrouping: boolean): string {
  if (decimals > 0) {
    return n.toFixed(decimals);
  }
  const rounded = Math.round(n);
  return useGrouping ? rounded.toLocaleString() : String(rounded);
}

/**
 * Smoothly interpolates displayed telemetry figures using GSAP while preserving SSR visibility.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  useGrouping = true,
  prefix = "",
  suffix = "",
  duration = 0.9,
  scrollTriggered = false,
}: AnimatedNumberProps) {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const previousRef = useRef<number>(0);

  useIsomorphicLayoutEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    ensureGsapRegistered();
    if (prefersReducedMotion()) {
      el.textContent = `${prefix}${formatNumber(value, decimals, useGrouping)}${suffix}`;
      previousRef.current = value;
      return;
    }

    const startVal = previousRef.current;
    const proxy = { val: startVal };

    const ctx = gsap.context(() => {
      gsap.to(proxy, {
        val: value,
        duration,
        ease: "power2.out",
        onUpdate: () => {
          if (spanRef.current) {
            spanRef.current.textContent = `${prefix}${formatNumber(proxy.val, decimals, useGrouping)}${suffix}`;
          }
        },
        onComplete: () => {
          previousRef.current = value;
          if (spanRef.current) {
            spanRef.current.textContent = `${prefix}${formatNumber(value, decimals, useGrouping)}${suffix}`;
          }
        },
        ...(scrollTriggered
          ? {
              scrollTrigger: {
                trigger: el,
                start: "top 90%",
                once: true,
              },
            }
          : {}),
      });
    }, spanRef);

    return () => ctx.revert();
  }, [value, decimals, useGrouping, prefix, suffix, duration, scrollTriggered]);

  return (
    <span ref={spanRef}>
      {prefix}
      {formatNumber(value, decimals, useGrouping)}
      {suffix}
    </span>
  );
}
