"use client";

import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { Flip } from "gsap/Flip";
import { Observer } from "gsap/Observer";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";

/**
 * Ponto único de registro do GSAP. Importe sempre daqui para garantir que os
 * plugins estejam registrados antes do primeiro uso.
 */
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText, Flip, CustomEase, Observer, useGSAP);

  /* "mordida": arranca rápido, passa do ponto e assenta. */
  CustomEase.create("bite", "M0,0 C0.14,0.62 0.24,1.06 0.52,1.03 0.74,1.012 0.86,1 1,1");
  /* saída longa e macia. */
  CustomEase.create("apple", "0.16,1,0.3,1");

  // Barra de endereço do celular aparecendo/sumindo não recalcula tudo.
  ScrollTrigger.config({ ignoreMobileResize: true });
  gsap.defaults({ ease: "power3.out" });

  if (process.env.NODE_ENV !== "production") {
    Object.assign(window, { gsap, ScrollTrigger });
  }
}

export { gsap, ScrollTrigger, SplitText, Flip, CustomEase, Observer, useGSAP };
