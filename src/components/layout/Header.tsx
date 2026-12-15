"use client";

import { useEffect, useRef, useState } from "react";

import { usePack } from "@/components/catalog/PackProvider";
import { lockScroll, scrollToTarget } from "@/components/effects/SmoothScroll";
import { CanIcon, CloseIcon, InstagramIcon, MenuIcon } from "@/components/ui/Icons";
import { NAV, SITE } from "@/data/site";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/motion";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`logo ${className}`}>
      <i className="logo__claw" aria-hidden />
      <span className="logo__text">
        <i className="logo__word" aria-hidden />
        <span className="logo__ed hud">× NAZUNA</span>
      </span>
      <span className="sr-only">Monster Energy × Nazuna</span>
    </span>
  );
}

export function Header() {
  const root = useRef<HTMLElement>(null);
  const [menu, setMenu] = useState(false);
  const { count, setOpen, registerTarget } = usePack();
  const packBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => registerTarget(packBtn.current), [registerTarget]);

  /* some ao rolar para baixo, volta ao subir; ganha fundo depois da hero */
  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      gsap.set(el, { yPercent: -120 });
      const show = () => gsap.to(el, { yPercent: 0, duration: 0.9, ease: "apple", delay: 0.6 });
      if (document.documentElement.dataset.intro === "done") show();
      else window.addEventListener("intro", show, { once: true });

      let hidden = false;
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          const y = self.scroll();
          el.classList.toggle("is-solid", y > window.innerHeight * 0.5);
          const hide = self.direction === 1 && y > window.innerHeight * 1.2 && Math.abs(self.getVelocity()) > 40;
          const reveal = self.direction === -1;
          if (hide && !hidden) {
            hidden = true;
            gsap.to(el, { yPercent: -130, duration: 0.5, ease: "power3.in", overwrite: true });
          } else if (reveal && hidden) {
            hidden = false;
            gsap.to(el, { yPercent: 0, duration: 0.6, ease: "apple", overwrite: true });
          }
        },
      });
      return () => window.removeEventListener("intro", show);
    },
    { scope: root },
  );

  useEffect(() => {
    if (!menu) return;
    lockScroll(true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    return () => {
      lockScroll(false);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  /* menu do celular: itens sobem em cascata */
  useGSAP(
    () => {
      if (!menu || prefersReducedMotion()) return;
      gsap.fromTo(".mmenu__link", { yPercent: 110 }, { yPercent: 0, duration: 0.9, stagger: 0.06, ease: "apple", delay: 0.1 });
      gsap.fromTo(".mmenu__foot", { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.7, delay: 0.4, ease: "apple" });
    },
    { dependencies: [menu] },
  );

  const go = (href: string) => {
    setMenu(false);
    window.setTimeout(() => scrollToTarget(href), menu ? 260 : 0);
  };

  return (
    <>
      <header className="hd" ref={root}>
        <div className="hd__bar glass">
          <a
            href="#inicio"
            className="hd__logo"
            onClick={(e) => {
              e.preventDefault();
              go("#inicio");
            }}
            aria-label="Voltar ao início"
          >
            <Logo />
          </a>

          <nav className="hd__nav" aria-label="Seções">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                onClick={(e) => {
                  e.preventDefault();
                  go(n.href);
                }}
              >
                <span className="jp" aria-hidden>
                  {n.jp}
                </span>
                {n.label}
              </a>
            ))}
          </nav>

          <div className="hd__right">
            <span className="hd__score hud" aria-hidden>
              <small>SCORE</small>
              <b data-score>000000</b>
            </span>
            <button className="hd__pack" ref={packBtn} onClick={() => setOpen(true)} aria-label={`Abrir meu pack (${count} latas)`}>
              <CanIcon />
              <span className="hd__pack-label">Pack</span>
              <b className="hd__count" data-empty={count === 0}>
                {count}
              </b>
            </button>
            <button className="hd__menu icon-btn" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-label="Menu">
              {menu ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>
      </header>

      <div className={`mmenu${menu ? " is-open" : ""}`} aria-hidden={!menu}>
        <nav className="mmenu__nav" aria-label="Menu">
          {NAV.map((n, i) => (
            <a
              key={n.href}
              href={n.href}
              tabIndex={menu ? 0 : -1}
              onClick={(e) => {
                e.preventDefault();
                go(n.href);
              }}
            >
              <span className="mmenu__link">
                <small className="hud">0{i + 1}</small>
                {n.label}
                <span className="jp">{n.jp}</span>
              </span>
            </a>
          ))}
        </nav>
        <div className="mmenu__foot">
          <a href={SITE.instagram} target="_blank" rel="noreferrer" tabIndex={menu ? 0 : -1}>
            <InstagramIcon /> {SITE.handle}
          </a>
          <p className="hud">UNLEASH THE NIGHT</p>
        </div>
      </div>
    </>
  );
}
