"use client";

import { useEffect } from "react";

// Elements that fade up as they enter the viewport. Siblings are staggered.
const SELECTOR = [
  ".section-header",
  ".competitor-world-heading",
  ".competitor-brand",
  ".problem-section .growth-title",
  ".research-tags",
  ".problem-section .growth-body",
  ".card-grid > *",
  ".opportunity-tabs",
  ".opportunity-detail",
  ".experiment-card",
].join(",");

export default function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const els = document.querySelectorAll<HTMLElement>(SELECTOR);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          el.classList.add("is-visible");
          observer.unobserve(el);
          // Drop the stagger once revealed so hover transitions stay snappy.
          setTimeout(() => (el.style.transitionDelay = ""), 1200);
        });
      },
      { rootMargin: "0px 0px -10% 0px" },
    );

    els.forEach((el) => {
      const siblings = [...(el.parentElement?.children ?? [])].filter((c) =>
        c.matches(SELECTOR),
      );
      const index = Math.max(siblings.indexOf(el), 0);
      el.style.transitionDelay = `${Math.min(index, 4) * 80}ms`;
      el.classList.add("reveal");
      observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  return null;
}
