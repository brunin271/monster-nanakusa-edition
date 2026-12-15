"use client";

import { useRef } from "react";

import { usePack } from "@/components/catalog/PackProvider";
import { scrollToTarget } from "@/components/effects/SmoothScroll";
import { Logo } from "@/components/layout/Header";
import { ArrowRight, ExternalIcon, InstagramIcon } from "@/components/ui/Icons";
import { LOGO_CREDIT, PHOTOS } from "@/data/credits";
import { DISCLAIMER, NAV, SITE } from "@/data/site";
import { gsap, SplitText, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/motion";

export function Footer() {
  const root = useRef<HTMLElement>(null);
  const { setOpen } = usePack();

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const split = SplitText.create(".ft__giant", { type: "chars", charsClass: "ft__gc" });
      gsap.fromTo(
        split.chars,
        { yPercent: 100, autoAlpha: 0 },
        {
          yPercent: 0,
          autoAlpha: 1,
          stagger: 0.04,
          ease: "power3.out",
          scrollTrigger: { trigger: ".ft__giant", start: "top 95%", end: "bottom 70%", scrub: 0.8 },
        },
      );
      gsap.from(".ft__cta > *", {
        y: 40,
        autoAlpha: 0,
        stagger: 0.08,
        duration: 1,
        ease: "apple",
        scrollTrigger: { trigger: ".ft__cta", start: "top 80%" },
      });
      gsap.fromTo(
        ".ft__claw",
        { clipPath: "inset(0 0 100% 0)", yPercent: -10 },
        { clipPath: "inset(0 0 0% 0)", yPercent: 0, ease: "none", scrollTrigger: { trigger: ".ft__cta", start: "top 85%", end: "top 30%", scrub: 0.8 } },
      );
    },
    { scope: root },
  );

  const credits = Object.values(PHOTOS);

  return (
    <footer className="ft" ref={root}>
      <div className="ft__cta wrap">
        <i className="ft__claw" aria-hidden />
        <p className="eyebrow eyebrow--green">Game over? Nunca.</p>
        <h2 className="section-title">
          Monte o seu
          <br />
          <em>pack da noite</em>
        </h2>
        <div className="ft__actions">
          <button className="btn btn--green" onClick={() => scrollToTarget("#catalogo")}>
            Abrir a geladeira <ArrowRight width={18} height={18} />
          </button>
          <button className="btn btn--glass" onClick={() => setOpen(true)}>
            Ver meu pack
          </button>
        </div>
      </div>

      <p className="ft__giant display" aria-hidden>
        Unleash the night
      </p>

      <div className="ft__grid wrap">
        <div className="ft__brand">
          <Logo />
          <p>Edição Nanakusa · {SITE.slogan}. Um passeio noturno pelos sabores Monster Energy.</p>
        </div>
        <nav className="ft__col" aria-label="Rodapé">
          <h3 className="hud">Navegar</h3>
          {NAV.map((n) => (
            <a
              key={n.href}
              href={n.href}
              onClick={(e) => {
                e.preventDefault();
                scrollToTarget(n.href);
              }}
            >
              {n.label}
            </a>
          ))}
        </nav>
        <div className="ft__col">
          <h3 className="hud">Monster oficial</h3>
          <a href={SITE.instagram} target="_blank" rel="noreferrer">
            <InstagramIcon width={16} height={16} /> {SITE.handle}
          </a>
          <a href={SITE.official} target="_blank" rel="noreferrer">
            <ExternalIcon width={16} height={16} /> monsterenergy.com
          </a>
        </div>
        <details className="ft__credits">
          <summary className="hud">Créditos das imagens</summary>
          <ul>
            <li>Ilustração da hero: referência fornecida para o projeto (fan art de Nazuna Nanakusa).</li>
            {LOGO_CREDIT.source && (
              <li>
                Logo Monster Energy:{" "}
                <a href={LOGO_CREDIT.source} target="_blank" rel="noreferrer">
                  Wikimedia Commons
                </a>{" "}
                ({LOGO_CREDIT.license}).
              </li>
            )}
            {credits.map((c) => (
              <li key={c.src}>
                <a href={c.source} target="_blank" rel="noreferrer">
                  {c.title}
                </a>{" "}
                — {c.author || "autor desconhecido"} · {c.license}
              </li>
            ))}
          </ul>
        </details>
      </div>

      <div className="ft__legal wrap">
        <p>{DISCLAIMER}</p>
        <p className="hud">© {new Date().getFullYear()} · PRESS START TO CONTINUE</p>
      </div>
    </footer>
  );
}
