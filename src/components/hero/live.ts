import { bindTex, fitCanvas, fullscreenProgram, getGL, imageTexture, loadImage, type Program } from "@/lib/gl";

/**
 * Nazuna "viva" — a ilustração em duas camadas WebGL:
 *
 *  fundo  (nazuna-bg.webp)  placa sem a personagem: foco/desfoque (rack focus),
 *                           paralaxe, lua pulsando e vaga-lumes.
 *  frente (nazuna-fg.webp)  a personagem recortada, deformada por um campo de
 *                           movimento (respiração, cabeça, tranças, mão do
 *                           "V", lata, piscada, baba escorrendo) e com luz de
 *                           contorno vinda da lua.
 *
 * Entre os dois canvases fica o título em HTML — por isso ele passa *atrás*
 * dela. Coordenadas em fração da imagem (0–1, y para baixo), medidas na
 * ilustração de referência.
 */

const COMMON = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
const float ASP = 1.7777778;
const vec2 MOON = vec2(0.565, 0.375);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
`;

const BG_FS = `${COMMON}
uniform sampler2D uBg;
uniform float uTime, uReveal, uFocus, uZoom, uDissolve;
uniform vec2 uPtr;

void main() {
  vec2 uv = (vUv - 0.5) / uZoom + 0.5 + uPtr * vec2(-0.010, -0.007);
  // desfoque de lente: mip + 4 amostras giradas
  float lod = mix(5.6, 3.1, uFocus);
  float r = exp2(lod) / 1600.0 * 0.9;
  float a = uTime * 0.05;
  vec2 d1 = vec2(cos(a), sin(a)) * r, d2 = vec2(-d1.y, d1.x);
  vec3 c = textureLod(uBg, uv, lod).rgb * 0.36
         + (textureLod(uBg, uv + d1, lod).rgb + textureLod(uBg, uv - d1, lod).rgb
          + textureLod(uBg, uv + d2, lod).rgb + textureLod(uBg, uv - d2, lod).rgb) * 0.16;

  vec2 q = vUv * vec2(ASP, 1.0);
  float dm = length(q - MOON * vec2(ASP, 1.0));

  // a placa de fundo guarda um "fantasma" claro da lata desenhada (resto do
  // recorte): ali o fundo vira só desfoque escuro, para quando ela se desfaz
  vec2 cq = q - vec2(0.2439 * ASP, 0.4529);
  float cs = sin(0.2688), cc = cos(0.2688);
  cq = vec2(cc * cq.x - cs * cq.y, cs * cq.x + cc * cq.y);
  float canBox = (1.0 - smoothstep(0.12, 0.2, abs(cq.x))) * (1.0 - smoothstep(0.28, 0.36, abs(cq.y)));
  c = mix(c, textureLod(uBg, uv + vec2(0.0, 0.05), 7.0).rgb * 0.55, canBox * smoothstep(0.0, 0.6, uDissolve));

  // lua respirando
  float pulse = 0.5 + 0.5 * sin(uTime * 0.7);
  c += vec3(0.30, 1.0, 0.72) * exp(-pow(dm / 0.62, 2.0)) * (0.05 + 0.05 * pulse);

  // vaga-lumes subindo
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 22; i++) {
    float fi = float(i);
    float sp = 0.018 + 0.03 * hash(vec2(fi, 3.1));
    float x = hash(vec2(fi, 1.7)) * ASP + 0.03 * sin(uTime * (0.4 + hash(vec2(fi, 9.0))) + fi);
    float y = 1.08 - fract(hash(vec2(fi, 5.3)) + uTime * sp) * 1.25;
    float s = 0.0016 + 0.0034 * hash(vec2(fi, 7.7));
    float fl = 0.55 + 0.45 * sin(uTime * (2.0 + 3.0 * hash(vec2(fi, 2.2))) + fi * 4.0);
    float dd = length(q - vec2(x, y));
    glow += mix(vec3(0.55, 1.0, 0.35), vec3(0.45, 0.95, 1.0), hash(vec2(fi, 4.4))) * (s * s / (dd * dd + s * s * 0.6)) * fl * 0.55;
  }
  c += glow * smoothstep(0.0, 0.35, uReveal);

  // nascer da lua: a cena acende a partir dela
  float R = uReveal * 2.3;
  float lit = smoothstep(R, R - 0.45, dm);
  float ring = exp(-pow((dm - R) / 0.05, 2.0)) * (1.0 - uReveal) * 1.4;
  c = c * lit + vec3(0.45, 1.0, 0.75) * ring;

  // vinheta
  float v = length((vUv - vec2(0.5, 0.46)) * vec2(1.0, 1.25));
  c *= mix(1.0, 0.38, smoothstep(0.42, 0.95, v));
  o = vec4(c, 1.0);
}`;

const FG_FS = `${COMMON}
uniform sampler2D uFg;
uniform float uTime, uBlink, uLight, uRim, uDissolve, uWiggle, uKick, uDrip, uZoom;
uniform vec2 uPtr;

float soft(vec2 q, vec2 c, vec2 r) { return 1.0 - smoothstep(0.42, 1.0, length((q - c) / r)); }
vec2 rotAbout(vec2 q, vec2 p, float a) {
  float s = sin(a), co = cos(a);
  vec2 d = q - p;
  return p + vec2(co * d.x - s * d.y, s * d.x + co * d.y);
}
float seg(vec2 q, vec2 a, vec2 b, float r, out float h) {
  vec2 pa = q - a, ba = b - a;
  h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return 1.0 - smoothstep(r * 0.35, r, length(pa - ba * h));
}
vec2 P(vec2 uv) { return uv * vec2(ASP, 1.0); }

void main() {
  float t = uTime;
  vec2 uv = (vUv - 0.5) / uZoom + 0.5 + uPtr * vec2(0.006, 0.004);
  vec2 q = P(uv);
  vec2 s = q;

  // corpo inteiro: balanço leve ancorado embaixo + respiração
  s = rotAbout(s, P(vec2(0.55, 1.15)), 0.004 * sin(t * 0.55));
  float br = sin(t * 1.45);
  s.y += (1.0 - uv.y) * 0.0042 * br;

  // cabeça (com franja, tranças e a mão do "V") gira no pescoço
  float wH = soft(q, P(vec2(0.565, 0.2)), vec2(0.30, 0.27));
  float aH = 0.016 * sin(t * 0.9) + 0.007 * sin(t * 2.3 + 1.0) + uPtr.x * 0.03 + uKick * 0.06 * sin(t * 9.0);
  s += (rotAbout(q, P(vec2(0.545, 0.47)), -aH) - q) * wH;
  s.y += wH * (0.0028 * sin(t * 1.45 + 0.7) - uPtr.y * 0.004);

  // tranças: pêndulo, mais solto na ponta
  float h;
  float wL = seg(q, P(vec2(0.395, 0.17)), P(vec2(0.428, 0.4)), 0.055, h);
  s.x += wL * h * h * 0.012 * sin(t * 2.1 - 0.4 + uPtr.x);
  float wR = seg(q, P(vec2(0.633, 0.37)), P(vec2(0.683, 0.48)), 0.05, h);
  s.x += wR * h * h * 0.010 * sin(t * 2.3 + 1.3);
  s.y += wR * h * 0.004 * sin(t * 2.3 + 2.0);

  // mão do "V": tremidinha de vez em quando (e no clique)
  float wV = soft(q, P(vec2(0.675, 0.29)), vec2(0.14, 0.15));
  float env = pow(max(0.0, sin(t * 0.5)), 10.0);
  float aV = 0.05 * env * sin(t * 15.0) + uWiggle * 0.09 * sin(t * 17.0);
  s += (rotAbout(q, P(vec2(0.74, 0.38)), -aV) - q) * wV;

  // braço da lata: flutua
  float wC = soft(q, P(vec2(0.245, 0.47)), vec2(0.27, 0.38));
  float aC = 0.012 * sin(t * 1.1 + 0.8) + uPtr.x * 0.012;
  s += (rotAbout(q, P(vec2(0.40, 0.56)), -aC) - q) * wC;
  s.y += wC * 0.004 * sin(t * 1.1 + 0.8);

  // piscada: os olhos "fecham" achatando em torno da linha central
  vec2 eL = P(vec2(0.513, 0.2)), eR = P(vec2(0.605, 0.252));
  float bL = soft(s, eL, vec2(0.05, 0.03));
  float bR = soft(s, eR, vec2(0.046, 0.028));
  s.y += (s.y - eL.y) * 3.4 * uBlink * bL;
  s.y += (s.y - eR.y) * 3.4 * uBlink * bR;

  // baba: estica e solta uma gota
  float wD = (1.0 - smoothstep(0.007, 0.016, abs(q.x - P(vec2(0.546, 0.0)).x))) * smoothstep(0.34, 0.4, uv.y) * (1.0 - smoothstep(0.55, 0.62, uv.y));
  s.y -= wD * 0.018 * uDrip * smoothstep(0.36, 0.57, uv.y);

  vec2 st = s / vec2(ASP, 1.0);
  vec4 c = texture(uFg, st);

  // gota caindo
  float cyc = fract(t / 4.2);
  float fall = max(0.0, cyc - 0.55) / 0.45;
  vec2 dp = P(vec2(0.547, 0.565 + fall * fall * 0.42));
  float dd = length((q - dp) * vec2(1.0, 0.7));
  float drop = smoothstep(0.0075, 0.004, dd) * step(0.001, fall) * (1.0 - fall);
  vec3 dropC = vec3(0.6, 1.0, 0.25);

  // luz de contorno vinda da lua
  vec2 toMoon = normalize(P(MOON) - q);
  float aOff = texture(uFg, st + toMoon * vec2(0.0045 / ASP, 0.0045)).a;
  float rim = clamp(c.a - aOff, 0.0, 1.0);
  vec3 rimC = vec3(0.55, 1.0, 0.78) * rim * (0.7 + 0.3 * sin(t * 0.7));

  vec3 col = c.rgb;
  col = mix(col * 0.045, col, uLight);
  col += rimC * mix(1.6, 0.55, uLight) * uRim;

  // a lata desenhada se desfaz em energia quando a real sai da mão
  if (uDissolve > 0.0) {
    vec2 cq = rotAbout(q, P(vec2(0.2439, 0.4529)), radians(15.4)) - P(vec2(0.2439, 0.4529));
    float box = (1.0 - smoothstep(0.14, 0.175, abs(cq.x))) * (1.0 - smoothstep(0.33, 0.4, abs(cq.y)));
    float n = noise(q * 38.0) * 0.6 + noise(q * 90.0) * 0.4;
    float th = uDissolve * 1.15;
    float gone = smoothstep(th - 0.04, th, n) * box;
    float edge = (1.0 - smoothstep(0.0, 0.06, abs(n - th))) * box * step(0.001, uDissolve) * (1.0 - uDissolve);
    float keep = 1.0 - (1.0 - gone) * box;
    c.a *= keep;
    col *= keep;
    col += vec3(0.6, 1.0, 0.3) * edge * 1.6 * c.a;
  }

  o = vec4(col, c.a) + vec4(dropC * drop, drop) * 0.9 * uLight;
}`;

export interface LiveState {
  /** 0 → 1: a cena acende a partir da lua */
  reveal: number;
  /** 0 → 1: personagem sai da silhueta */
  light: number;
  /** 0 → 1: foco do fundo (rack focus) */
  focus: number;
  /** intensidade da luz de contorno */
  rim: number;
  /** 0 aberto, 1 fechado (piscada manual; a automática soma) */
  blink: number;
  /** lata desenhada se desfazendo */
  dissolve: number;
  /** tremidinha da mão (clique) */
  wiggle: number;
  /** "susto" da cabeça */
  kick: number;
  /** aproximação leve da câmera (1 = enquadramento normal) */
  zoom: number;
}

export class NazunaLive {
  readonly state: LiveState = { reveal: 0, light: 0, focus: 0, rim: 0, blink: 1, dissolve: 0, wiggle: 0, kick: 0, zoom: 1 };
  private bg: WebGL2RenderingContext;
  private fg: WebGL2RenderingContext;
  private pb!: Program;
  private pf!: Program;
  private tb: WebGLTexture | null = null;
  private tf: WebGLTexture | null = null;
  private raf = 0;
  private t0 = performance.now();
  private running = false;
  private ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  private autoBlink = { next: 2.5, start: -10 };
  private ro: ResizeObserver;
  private dead = false;
  ready = false;

  static create(bgCanvas: HTMLCanvasElement, fgCanvas: HTMLCanvasElement) {
    const bg = getGL(bgCanvas, { alpha: false });
    const fg = getGL(fgCanvas);
    if (!bg || !fg) return null;
    try {
      return new NazunaLive(bgCanvas, fgCanvas, bg, fg);
    } catch (e) {
      console.warn("[nazuna] sem WebGL:", e);
      return null;
    }
  }

  private constructor(
    private bgCanvas: HTMLCanvasElement,
    private fgCanvas: HTMLCanvasElement,
    bg: WebGL2RenderingContext,
    fg: WebGL2RenderingContext,
  ) {
    this.bg = bg;
    this.fg = fg;
    this.pb = fullscreenProgram(bg, BG_FS, ["uBg", "uTime", "uReveal", "uFocus", "uZoom", "uDissolve", "uPtr"]);
    this.pf = fullscreenProgram(fg, FG_FS, ["uFg", "uTime", "uBlink", "uLight", "uRim", "uDissolve", "uWiggle", "uKick", "uDrip", "uZoom", "uPtr"]);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(fgCanvas);
  }

  async load(small: boolean) {
    const [b, f] = await Promise.all([loadImage("/images/hero/nazuna-bg.webp"), loadImage(small ? "/images/hero/nazuna-fg-sm.webp" : "/images/hero/nazuna-fg.webp")]);
    if (this.dead) return;
    this.tb = imageTexture(this.bg, b);
    this.tf = imageTexture(this.fg, f);
    this.ready = true;
    this.resize();
    this.frame(performance.now());
  }

  private resize() {
    // o fundo é desfocado: meia resolução basta
    fitCanvas(this.bgCanvas, 1, 1_200_000, 0.6);
    fitCanvas(this.fgCanvas, 2, 4_000_000);
    if (this.ready && !this.running) this.frame(performance.now());
  }

  pointer(x: number, y: number) {
    this.ptr.tx = x;
    this.ptr.ty = y;
  }

  /** clique/toque nela: pisca, tremidinha e "susto" */
  poke() {
    this.autoBlink.start = this.time();
    this.state.wiggle = 1;
    this.state.kick = 1;
  }

  private time() {
    return (performance.now() - this.t0) / 1000;
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (now: number) => {
      if (!this.running) return;
      this.frame(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private frame(now: number) {
    if (!this.ready) return;
    const t = (now - this.t0) / 1000;
    const s = this.state;
    const p = this.ptr;
    p.x += (p.tx - p.x) * 0.06;
    p.y += (p.ty - p.y) * 0.06;
    s.wiggle *= 0.965;
    s.kick *= 0.95;

    // piscada automática (às vezes dupla)
    const ab = this.autoBlink;
    if (t > ab.next) {
      ab.start = t;
      ab.next = t + 2.6 + Math.random() * 3.4;
      if (Math.random() < 0.25) ab.next = t + 0.32;
    }
    const k = (t - ab.start) / 0.17;
    const auto = k >= 0 && k <= 1 ? Math.sin(k * Math.PI) : 0;
    const blink = Math.min(1, Math.max(s.blink, auto));
    const drip = Math.pow(Math.max(0, Math.sin(((t / 4.2) % 1) * Math.PI * 0.92)), 1.5);

    const b = this.bg;
    b.viewport(0, 0, this.bgCanvas.width, this.bgCanvas.height);
    this.pb.use();
    bindTex(b, 0, this.tb, this.pb.u.uBg);
    b.uniform1f(this.pb.u.uTime, t);
    b.uniform1f(this.pb.u.uReveal, s.reveal);
    b.uniform1f(this.pb.u.uFocus, s.focus);
    b.uniform1f(this.pb.u.uZoom, s.zoom);
    b.uniform1f(this.pb.u.uDissolve, s.dissolve);
    b.uniform2f(this.pb.u.uPtr, p.x, p.y);
    this.pb.draw();

    const f = this.fg;
    f.viewport(0, 0, this.fgCanvas.width, this.fgCanvas.height);
    f.clearColor(0, 0, 0, 0);
    f.clear(f.COLOR_BUFFER_BIT);
    this.pf.use();
    bindTex(f, 0, this.tf, this.pf.u.uFg);
    f.uniform1f(this.pf.u.uTime, t);
    f.uniform1f(this.pf.u.uBlink, blink);
    f.uniform1f(this.pf.u.uLight, s.light);
    f.uniform1f(this.pf.u.uRim, s.rim);
    f.uniform1f(this.pf.u.uDissolve, s.dissolve);
    f.uniform1f(this.pf.u.uWiggle, s.wiggle);
    f.uniform1f(this.pf.u.uKick, s.kick);
    f.uniform1f(this.pf.u.uDrip, drip);
    f.uniform1f(this.pf.u.uZoom, s.zoom);
    f.uniform2f(this.pf.u.uPtr, p.x, p.y);
    this.pf.draw();
  }

  /** desenha um quadro fora do laço (movimento reduzido) */
  renderOnce() {
    this.frame(performance.now());
  }

  /**
   * Libera texturas e programas, mas NÃO perde o contexto: no modo estrito do
   * React o efeito roda duas vezes e o mesmo canvas é reaproveitado — um
   * contexto perdido ali derrubaria a hero para as imagens estáticas.
   */
  destroy() {
    this.dead = true;
    this.ready = false;
    this.stop();
    this.ro.disconnect();
    this.bg.deleteTexture(this.tb);
    this.fg.deleteTexture(this.tf);
    this.bg.deleteProgram(this.pb.prog);
    this.fg.deleteProgram(this.pf.prog);
  }
}
