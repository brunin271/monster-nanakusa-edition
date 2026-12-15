"use client";

import { useRef } from "react";

import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/motion";

const ROW_A = ["Unleash the Night", "Liberte a fera", "夜ふかし", "Edição Nanakusa", "Zero açúcar, toda a fera", "A noite é sua"];
const ROW_B = ["Zero Ultra", "Original", "Paradise", "Violet", "Rosá", "Watermelon", "Fiesta", "Mango Loco", "Pipeline Punch", "Pacific Punch"];

function Row({ items, className }: { items: string[]; className: string }) {
  const content = (
    <>
      {items.map((t) => (
        <span className="tk__item" key={t}>
          {t}
          <i className="tk__claw" aria-hidden />
        </span>
      ))}
    </>
  );
  return (
    <div className={`tk__row ${className}`}>
      <div className="tk__track">
        <div className="tk__group">{content}</div>
        <div className="tk__group" aria-hidden>
          {content}
        </div>
      </div>
    </div>
  );
}

/**
 * Duas fitas cruzadas (fita de "cuidado" de madrugada). Cada uma corre num
 * sentido; a velocidade da rolagem empurra, inverte e entorta as duas.
 */
export function Ticker() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el || prefersReducedMotion()) return;
      const tracks = gsap.utils.toArray<HTMLElement>(".tk__track", el);
      const state = tracks.map((t, i) => ({
        el: t,
        x: 0,
        dir: i === 0 ? -1 : 1,
        width: 0,
        setX: gsap.quickSetter(t, "x", "px"),
        setSkew: gsap.quickSetter(t, "skewX", "deg"),
      }));
      const measure = () => state.forEach((s) => (s.width = (s.el.firstElementChild as HTMLElement).offsetWidth));
      measure();

      let boost = 0;
      let skew = 0;
      let inView = false;

      const st = ScrollTrigger.create({
        trigger: el,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => (inView = self.isActive),
        onRefresh: measure,
        onUpdate: (self) => {
          const v = self.getVelocity();
          boost = gsap.utils.clamp(-16, 16, v / 150);
          if (Math.abs(v) > 40) {
            const d = v > 0 ? 1 : -1;
            state[0].dir = -d;
            state[1].dir = d;
          }
        },
      });

      const tick = (_t: number, dt: number) => {
        if (!inView) return;
        const f = dt / 16.67;
        boost *= 0.93;
        skew += (gsap.utils.clamp(-9, 9, boost * 0.7) - skew) * 0.12;
        state.forEach((s, i) => {
          if (!s.width) return;
          s.x += s.dir * (1.2 + Math.abs(boost)) * f;
          s.x = gsap.utils.wrap(-s.width, 0, s.x);
          s.setX(s.x);
          s.setSkew(i === 0 ? skew : -skew);
        });
      };
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        st.kill();
      };
    },
    { scope: root },
  );

  return (
    <div className="tk" ref={root} aria-label="Unleash the Night — Edição Nanakusa">
      <Row items={ROW_A} className="tk__row--a" />
      <Row items={ROW_B} className="tk__row--b" />
    </div>
  );
}
