"use client";

import { useRef, type CSSProperties } from "react";

import { PHOTOS } from "@/data/credits";
import { gsap, SplitText, useGSAP } from "@/lib/gsap";
import { isFinePointer, prefersReducedMotion } from "@/lib/motion";

const STATS = [
  { label: "Noite", value: 99, color: "var(--violet-hot)" },
  { label: "Mordida", value: 92, color: "var(--pink)" },
  { label: "Velocidade", value: 88, color: "var(--cyan)" },
  { label: "Cafeína", value: 100, color: "var(--green-hot)", max: true },
];

const PROFILE = [
  ["Classe", "Vampira"],
  ["Turno", "22h — 5h"],
  ["Bebida", "Monster Zero Ultra"],
  ["Hobby", "Rodar a cidade de madrugada"],
];

/**
 * Card de personagem estilo "select player": o retrato (recorte da própria
 * ilustração da hero) é escaneado na entrada, os atributos enchem e contam.
 * Ao lado, o manifesto acende palavra a palavra com a rolagem.
 */
export function Nazuna() {
  const root = useRef<HTMLElement>(null);
  const photo = PHOTOS["night-station"];

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const reduce = prefersReducedMotion();

      const words = SplitText.create(".nz__manifesto", { type: "words", wordsClass: "nz__w" });
      if (reduce) return;

      gsap.fromTo(
        words.words,
        { opacity: 0.13 },
        {
          opacity: 1,
          stagger: 0.1,
          ease: "none",
          scrollTrigger: { trigger: ".nz__manifesto", start: "top 78%", end: "bottom 45%", scrub: 0.8 },
        },
      );

      gsap.from(".nz__head > *", {
        y: 50,
        autoAlpha: 0,
        stagger: 0.08,
        duration: 1.1,
        ease: "apple",
        scrollTrigger: { trigger: el, start: "top 72%" },
      });

      /* retrato escaneado + atributos */
      const tl = gsap.timeline({ scrollTrigger: { trigger: ".nz__card", start: "top 75%" } });
      tl.fromTo(".nz__card", { y: 80, autoAlpha: 0, rotateX: 12, transformPerspective: 1200 }, { y: 0, autoAlpha: 1, rotateX: 0, duration: 1.2, ease: "apple" })
        .fromTo(".nz__portrait img", { clipPath: "inset(0 0 100% 0)", scale: 1.25 }, { clipPath: "inset(0 0 0% 0)", scale: 1, duration: 1.3, ease: "power3.inOut" }, 0.2)
        .fromTo(".nz__scanline", { top: "0%", autoAlpha: 1 }, { top: "100%", duration: 1.3, ease: "power3.inOut" }, 0.2)
        .to(".nz__scanline", { autoAlpha: 0, duration: 0.3 }, 1.4)
        .from(".nz__meta > *", { y: 24, autoAlpha: 0, stagger: 0.07, duration: 0.8, ease: "apple" }, 0.6)
        .fromTo(".nz__bar i", { scaleX: 0 }, { scaleX: 1, duration: 1.2, stagger: 0.1, ease: "power3.out" }, 0.9);

      el.querySelectorAll<HTMLElement>(".nz__val").forEach((n, i) => {
        const target = Number(n.dataset.v);
        const obj = { v: 0 };
        tl.to(obj, { v: target, duration: 1.2, ease: "power3.out", onUpdate: () => (n.textContent = String(Math.round(obj.v))) }, 0.9 + i * 0.1);
      });

      /* foto real: abre e desliza por dentro */
      gsap.fromTo(
        ".nz__photo",
        { clipPath: "inset(18% 12% 18% 12% round 28px)" },
        {
          clipPath: "inset(0% 0% 0% 0% round 28px)",
          ease: "none",
          scrollTrigger: { trigger: ".nz__photo", start: "top 90%", end: "top 40%", scrub: 0.8 },
        },
      );
      gsap.fromTo(
        ".nz__photo img",
        { yPercent: -12 },
        { yPercent: 12, ease: "none", scrollTrigger: { trigger: ".nz__photo", start: "top bottom", end: "bottom top", scrub: true } },
      );
      gsap.to(".nz__moon", {
        yPercent: -40,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
      });

      /* inclinação 3D do card no mouse */
      if (isFinePointer()) {
        const card = el.querySelector<HTMLElement>(".nz__card")!;
        const rx = gsap.quickTo(card, "rotateX", { duration: 0.8, ease: "power3.out" });
        const ry = gsap.quickTo(card, "rotateY", { duration: 0.8, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const r = card.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - 0.5) * 10);
          rx(((e.clientY - r.top) / r.height - 0.5) * -10);
          card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
          card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
        };
        const leave = () => {
          rx(0);
          ry(0);
        };
        card.addEventListener("pointermove", move);
        card.addEventListener("pointerleave", leave);
        return () => {
          card.removeEventListener("pointermove", move);
          card.removeEventListener("pointerleave", leave);
        };
      }
    },
    { scope: root },
  );

  return (
    <section className="nz" id="nazuna" ref={root} aria-labelledby="nz-title">
      <i className="nz__moon" aria-hidden />
      <div className="nz__inner wrap">
        <header className="nz__head">
          <p className="eyebrow">Player 1 · 夜ふかし</p>
          <h2 className="section-title" id="nz-title">
            A vampira <em>que não dorme</em>
          </h2>
        </header>

        <div className="nz__grid">
          <article className="nz__card glass ticks" aria-label="Ficha da Nazuna Nanakusa">
            <div className="nz__portrait">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/hero/nazuna-face.webp" alt="Retrato da Nazuna Nanakusa" width={600} height={600} loading="lazy" />
              <i className="nz__scanline" aria-hidden />
              <i className="nz__crt scan" aria-hidden />
              <span className="nz__tag hud">P1</span>
              <span className="nz__lv hud">LV ∞</span>
            </div>

            <div className="nz__meta">
              <h3 className="nz__name display">
                Nazuna
                <br />
                Nanakusa
              </h3>
              <dl className="nz__profile">
                {PROFILE.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <ul className="nz__stats">
                {STATS.map((s) => (
                  <li key={s.label} className="nz__bar" style={{ "--c": s.color, "--v": s.value / 100 } as CSSProperties}>
                    <span className="nz__label hud">{s.label}</span>
                    <b>
                      <i />
                    </b>
                    <span className="nz__num hud">
                      {s.max ? (
                        "MAX"
                      ) : (
                        <span className="nz__val" data-v={s.value}>
                          {s.value}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </article>

          <div className="nz__right">
            <p className="nz__manifesto">
              Tem gente que dorme às dez. Tem gente que <em>vive a noite.</em> Nazuna não pede licença pro sol: sai quando a cidade
              apaga, com uma <em>Monster gelada</em> na mão e a <em>lua verde</em> de testemunha. Sem toque de recolher, sem hora pra
              voltar. <strong>Fique acordado. A noite é sua.</strong>
            </p>

            {photo && (
              <figure className="nz__photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.src} alt="Uma lata de Monster Energy segurada à noite em frente a um posto de gasolina" width={photo.w} height={photo.h} loading="lazy" />
                <figcaption className="glass">
                  <span className="hud">FOTO REAL</span> Uma Monster de madrugada, no posto.
                </figcaption>
              </figure>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
