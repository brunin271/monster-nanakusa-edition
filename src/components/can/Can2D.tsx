import type { CSSProperties } from "react";

import { canSrc, type Flavor } from "@/data/flavors";

/**
 * Lata "de frente" para listas (catálogo, novidades, pack): a foto real
 * recortada, com reflexo que corre no hover e sombra no chão. A altura vem de
 * `--can-size`; a largura acompanha a proporção da lata.
 */
export function Can2D({ flavor, className = "", style, size = "sm" }: { flavor: Flavor; className?: string; style?: CSSProperties; size?: "sm" | "lg" }) {
  const src = canSrc(flavor.id, size);
  return (
    <div className={`can2d ${className}`} style={{ ...style, "--mask": `url("${src}")` } as CSSProperties} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="can2d__img" src={src} alt="" loading="lazy" decoding="async" draggable={false} />
      <i className="can2d__shine" />
    </div>
  );
}
