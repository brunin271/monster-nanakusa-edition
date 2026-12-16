"use client";

import { useEffect, useRef } from "react";

import { lockScroll } from "@/components/effects/SmoothScroll";
import { gsap } from "@/lib/gsap";
import { isMobile, prefersReducedMotion } from "@/lib/motion";

/** o que a abertura precisa para entrar inteira */
const assets = () => [
  "/brand/claw.png",
  "/images/hero/nazuna-bg.webp",
  isMobile() ? "/images/hero/nazuna-body-sm.webp" : "/images/hero/nazuna-body.webp",
  "/images/hero/nazuna-hand.webp",
  "/images/cans/zero-ultra.webp",
];
const MIN_TIME = 1.3;
/** a lua na ilustração (fração do palco da hero) */
const MOON = { x: 0.565, y: 0.37 };

function preload(src: string) {
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = src;
    if (img.complete) resolve();
  });
}

/**
 * A garra acende de baixo para cima conforme a abertura carrega. No fim, um
 * círculo se abre exatamente onde fica a lua da hero — e a lua "nasce" por
 * ele (evento `intro`).
 */
export function Loader() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const done = () => {
      document.documentElement.dataset.intro = "done";
      window.dispatchEvent(new Event("intro"));
    };
    if (!el) return done();

    const reduce = prefersReducedMotion();
    lockScroll(true);
    window.scrollTo(0, 0);

    const pct = el.querySelector<HTMLElement>(".ld__pct")!;
    const claw = el.querySelector<HTMLElement>(".ld__claw-fill")!;
    const ring = el.querySelector<HTMLElement>(".ld__ring")!;
    const state = { p: 0 };
    const list = assets();
    let loaded = 0;
    const total = list.length + 1;
    const render = () => {
      pct.textContent = String(Math.round(state.p)).padStart(3, "0");
      claw.style.clipPath = `inset(${100 - state.p}% 0 0 0)`;
    };

    const progress = gsap.to(state, { p: 12, duration: 0.4, onUpdate: render });
    const bump = () => {
      loaded++;
      progress.kill();
      gsap.to(state, { p: (loaded / total) * 100, duration: 0.6, ease: "power2.out", onUpdate: render, overwrite: true });
    };

    const t0 = performance.now();
    let cancelled = false;
    let tl: gsap.core.Timeline | null = null;
    Promise.all([...list.map((a) => preload(a).then(bump)), (document.fonts?.ready ?? Promise.resolve()).then(bump)]).then(() => {
      if (cancelled) return;
      const wait = Math.max(0, MIN_TIME - (performance.now() - t0) / 1000);

      // centro do círculo = a lua, onde quer que o palco esteja (desktop/celular)
      const st = document.querySelector(".hero__stage")?.getBoundingClientRect();
      const cx = st && st.width ? st.left + st.width * MOON.x : window.innerWidth / 2;
      const cy = st && st.height ? st.top + st.height * MOON.y : window.innerHeight * 0.4;
      const R = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)) + 60;
      el.style.setProperty("--cx", `${cx}px`);
      el.style.setProperty("--cy", `${cy}px`);

      const open = () => {
        lockScroll(false);
        done();
      };
      if (reduce) {
        tl = gsap.timeline().to(state, { p: 100, duration: 0.2, onUpdate: render, overwrite: true }).add(open).to(el, { autoAlpha: 0, duration: 0.3 }).set(el, { display: "none" });
        return;
      }
      tl = gsap
        .timeline({ delay: wait })
        .to(state, { p: 100, duration: 0.35, onUpdate: render, overwrite: true })
        .to(el.querySelector(".ld__center"), { autoAlpha: 0, scale: 0.94, y: -10, duration: 0.5, ease: "power2.in" }, "+=0.25")
        // a hero começa a acender por baixo um instante antes do círculo abrir
        .add(open, "-=0.2")
        .addLabel("hole", "-=0.05")
        .set(ring, { autoAlpha: 1 }, "hole")
        .fromTo(el, { "--r": 0 }, { "--r": R, duration: 1.5, ease: "expo.inOut" }, "hole")
        .to(ring, { autoAlpha: 0, duration: 0.5, ease: "power1.in" }, "-=0.55")
        .set(el, { display: "none" });
    });

    return () => {
      cancelled = true;
      tl?.kill();
      lockScroll(false);
    };
  }, []);

  return (
    <div className="ld" ref={root} aria-hidden>
      <i className="ld__ring" />
      <div className="ld__center">
        <div className="ld__claw">
          <i className="ld__claw-ghost" />
          <i className="ld__claw-fill" />
        </div>
        <p className="ld__pct hud">000</p>
        <p className="ld__line serif">a noite já vai começar…</p>
      </div>
    </div>
  );
}
