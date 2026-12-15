"use client";

import { useRef } from "react";

import { PHOTOS } from "@/data/credits";
import { gsap, useGSAP } from "@/lib/gsap";
import { MOBILE_QUERY, prefersReducedMotion } from "@/lib/motion";

const RING = [
  { key: "motogp-wheelie", cap: "MotoGP", sub: "Empinando em Silverstone" },
  { key: "nascar-54", cap: "NASCAR", sub: "O #54 garra preta" },
  { key: "drift", cap: "Drift", sub: "Fumaça em Roterdã" },
  { key: "cans-lineup", cap: "A linha", sub: "Ultra, Juice e a original" },
  { key: "motocross-legend", cap: "Motocross", sub: "Lenda do supercross" },
  { key: "night-station", cap: "Madrugada", sub: "Posto, 2h da manhã" },
  { key: "motogp-46", cap: "Pista", sub: "Yamaha a toda" },
  { key: "fridge", cap: "Geladeira", sub: "Toda loja tem uma fileira" },
  { key: "motogp-lemans", cap: "Le Mans", sub: "Curva no limite" },
  { key: "skate", cap: "Skate", sub: "Street league" },
  { key: "shelf", cap: "Prateleira", sub: "Escolha sua garra" },
  { key: "long-exposure", cap: "Velocidade", sub: "Longa exposição" },
].filter((r) => PHOTOS[r.key]);

const SPORTS = ["MotoGP", "NASCAR", "Supercross", "Drift", "Skate", "BMX", "Rally", "UFC", "Surfe", "Games"];

/**
 * Arena: fotos reais do universo Monster formam um anel 3D que gira com a
 * rolagem (o título fica no meio). As que passam por trás escurecem.
 */
export function Arena() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const reduce = prefersReducedMotion();
      const ring = el.querySelector<HTMLElement>(".ar__ring")!;
      const cards = gsap.utils.toArray<HTMLElement>(".ar__card", el);
      const step = 360 / cards.length;

      const layout = () => {
        const mobile = window.matchMedia(MOBILE_QUERY).matches;
        const w = cards[0].offsetWidth;
        const radius = Math.round(w / 2 / Math.tan(Math.PI / cards.length)) + (mobile ? 14 : 36);
        cards.forEach((c, i) => {
          c.style.transform = `rotateY(${i * step}deg) translateZ(${radius}px)`;
        });
      };
      layout();
      window.addEventListener("resize", layout);

      const shade = () => {
        const rot = Number(gsap.getProperty(ring, "rotationY")) || 0;
        cards.forEach((c, i) => {
          const facing = Math.cos(((i * step + rot) * Math.PI) / 180);
          c.style.setProperty("--lit", (0.22 + 0.78 * Math.max(0, facing)).toFixed(3));
          c.classList.toggle("is-front", facing > 0.92);
        });
      };

      if (!reduce) {
        gsap
          .timeline({
            scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: 0.8 },
            defaults: { ease: "none" },
            onUpdate: shade,
          })
          .fromTo(ring, { rotationY: 50, rotationX: -14 }, { rotationY: -250, rotationX: -2 }, 0);

        gsap.from(".ar__center > *", {
          y: 50,
          autoAlpha: 0,
          stagger: 0.08,
          duration: 1.1,
          ease: "apple",
          scrollTrigger: { trigger: ".ar__stage", start: "top 70%" },
        });
        gsap.from(".ar__sport", {
          y: 30,
          autoAlpha: 0,
          stagger: 0.04,
          duration: 0.8,
          ease: "apple",
          scrollTrigger: { trigger: ".ar__sports", start: "top 90%" },
        });
      }
      shade();

      return () => window.removeEventListener("resize", layout);
    },
    { scope: root },
  );

  return (
    <section className="ar grain" id="arena" ref={root} aria-labelledby="ar-title">
      <div className="ar__stage">
        <div className="ar__scene">
          <div className="ar__ring">
            {RING.map((r) => {
              const p = PHOTOS[r.key];
              return (
                <figure className="ar__card" key={r.key}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt={`${r.cap}: ${r.sub}`} width={p.w} height={p.h} loading="lazy" decoding="async" />
                  <figcaption>
                    <b className="hud">{r.cap}</b>
                    <span>{r.sub}</span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </div>

        <div className="ar__center">
          <p className="eyebrow eyebrow--green">Arena · 獣</p>
          <h2 className="section-title" id="ar-title">
            Onde a <em>fera</em>
            <br />
            vive
          </h2>
          <p className="ar__lead">Motor, asfalto, terra e madrugada. A garra está em todo lugar onde alguém se recusa a desacelerar.</p>
        </div>
      </div>

      <ul className="ar__sports wrap" aria-label="Esportes e universos Monster">
        {SPORTS.map((s) => (
          <li className="ar__sport hud" key={s}>
            {s}
          </li>
        ))}
      </ul>
    </section>
  );
}
