"use client";

import { useEffect, useRef } from "react";

import { gsap } from "@/lib/gsap";
import { isFinePointer, prefersReducedMotion } from "@/lib/motion";

/** cursor de mira: ponto verde + anel que cresce sobre o que é clicável */
export function Cursor() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || !isFinePointer() || prefersReducedMotion()) return;
    const dot = el.querySelector<HTMLElement>(".cursor__dot")!;
    const ring = el.querySelector<HTMLElement>(".cursor__ring")!;
    const label = el.querySelector<HTMLElement>(".cursor__label")!;
    const dx = gsap.quickTo(dot, "x", { duration: 0.08, ease: "power3.out" });
    const dy = gsap.quickTo(dot, "y", { duration: 0.08, ease: "power3.out" });
    const rx = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3.out" });
    const ry = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3.out" });

    let seen = false;
    const move = (e: PointerEvent) => {
      if (!seen) {
        // primeiro movimento: posiciona sem animar e só então mostra
        seen = true;
        gsap.set([dot, ring], { x: e.clientX, y: e.clientY });
        gsap.to(el, { autoAlpha: 1, duration: 0.3 });
      }
      dx(e.clientX);
      dy(e.clientY);
      rx(e.clientX);
      ry(e.clientY);
    };
    const over = (e: PointerEvent) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("a, button, [data-cursor], input, select, label");
      const text = t?.dataset.cursor ?? "";
      el.classList.toggle("is-hover", !!t);
      el.classList.toggle("has-label", !!text);
      label.textContent = text;
    };
    const leave = () => gsap.to(el, { autoAlpha: 0, duration: 0.2 });
    const enter = () => seen && gsap.to(el, { autoAlpha: 1, duration: 0.2 });

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerover", over, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    document.documentElement.addEventListener("pointerenter", enter);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", over);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.documentElement.removeEventListener("pointerenter", enter);
    };
  }, []);

  return (
    <div className="cursor" ref={root} aria-hidden>
      <span className="cursor__ring">
        <span className="cursor__label" />
      </span>
      <span className="cursor__dot" />
    </div>
  );
}
