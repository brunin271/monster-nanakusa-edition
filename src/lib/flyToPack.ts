import { gsap } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * A lata "voa" até o botão do pack: um clone sobe num arco, gira e encolhe
 * dentro do botão, que pulsa ao receber. `done` roda no pouso.
 */
export function flyToPack(source: HTMLElement | null, target: HTMLElement | null, done: () => void) {
  if (!source || !target || prefersReducedMotion()) {
    done();
    return;
  }
  const s = source.getBoundingClientRect();
  const t = target.getBoundingClientRect();
  if (s.width === 0) {
    done();
    return;
  }

  const clone = source.cloneNode(true) as HTMLElement;
  clone.classList.add("fly-clone");
  Object.assign(clone.style, {
    position: "fixed",
    left: `${s.left}px`,
    top: `${s.top}px`,
    width: `${s.width}px`,
    height: `${s.height}px`,
    margin: "0",
    zIndex: "400",
    pointerEvents: "none",
    transformOrigin: "50% 50%",
  });
  document.body.appendChild(clone);

  const dx = t.left + t.width / 2 - (s.left + s.width / 2);
  const dy = t.top + t.height / 2 - (s.top + s.height / 2);
  const scale = Math.max(0.08, Math.min(t.width / s.width, t.height / s.height) * 0.9);
  const lift = Math.min(200, Math.abs(dy) * 0.4 + 80);

  gsap
    .timeline({
      onComplete: () => {
        clone.remove();
        done();
        gsap.fromTo(target, { scale: 1.22 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.4)", clearProps: "scale" });
      },
    })
    .to(clone, { x: dx, duration: 0.85, ease: "power2.inOut" }, 0)
    .to(clone, { y: -lift, duration: 0.38, ease: "power2.out" }, 0)
    .to(clone, { y: dy, duration: 0.47, ease: "power2.in" }, 0.38)
    .to(clone, { scale, rotation: 300, duration: 0.85, ease: "power2.in" }, 0)
    .to(clone, { autoAlpha: 0.2, duration: 0.15 }, 0.72);
}
