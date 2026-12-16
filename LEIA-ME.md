# Monster Energy × Nazuna Nanakusa — Edição Nanakusa (conceito de fã)

Site conceito em **Next.js 16 (App Router) + TypeScript + GSAP/ScrollTrigger + Lenis + WebGL2**.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # produção
```

## O que tem

| Seção | Arquivo | Ideia |
|---|---|---|
| Carregamento | `src/components/effects/Loader.tsx` | A garra acende de baixo para cima; no fim, um círculo se abre exatamente na lua da hero. |
| Hero → Sabores | `src/components/sections/Saga.tsx` + `src/components/hero/live.ts` | **A Nazuna viva** em WebGL, montada como um rig 2D (no estilo do Live2D): o fundo (desfocado, lua pulsando, vaga-lumes), o corpo e a mão do "V" em camada própria. Ela respira, mexe a cabeça (segue o mouse) e as tranças balançam. A **piscada é de verdade**: a pálpebra de cima desce seguindo a curva do olho, cobre a íris e encosta na linha de baixo. Fecha rápido e abre mais devagar. A **mão gira presa no pulso**, com mola: o "V" dá um tranco e assenta. De vez em quando ela dá uma piscadela com o olho dentro do "V", e a baba pinga. O nome gigante passa *atrás* dela (só o contorno fica na frente). Clique/toque nela e ela pisca, dá o tranco no "V" e responde num balão. Entrada: a lua nasce, ela sai da silhueta e abre os olhos. Ao rolar, a lata desenhada se desfaz em energia, a **lata real** sai da mão, a ilustração encolhe até o card "P1" e os 12 sabores giram: o próximo aparece no verso da lata. |
| Fita | `Ticker.tsx` | Duas fitas cruzadas que aceleram com a velocidade da rolagem. |
| Nazuna | `Nazuna.tsx` | Ficha de "Player 1" com tilt 3D, manifesto que acende palavra a palavra, foto real com parallax. |
| Novidades | `News.tsx` | Trilho horizontal fixado com as latas dos lançamentos. |
| Arena | `Arena.tsx` | Anel 3D de fotos reais (corrida, drift, motocross, latas). |
| Catálogo | `src/components/catalog/*` | "A geladeira da Nazuna": filtros com GSAP Flip, busca, ordenação, modal com a lata real girando no arrasto e pack salvo no navegador. |

### Latas

- `src/components/can/CanSpin.tsx`: a lata girando em 3D a partir de **uma foto de frente**. Cada pixel vira um ângulo no cilindro, e a luz da foto é retirada e reaplicada, então o reflexo fica parado enquanto o rótulo gira. É usada na rolagem dos sabores e no modal.
- `src/components/can/Can2D.tsx`: a foto de frente, com um reflexo que corre no hover. É usada no catálogo, nas Novidades e no pack.
- Sem WebGL (ou com "reduzir movimento"), tudo cai para imagens estáticas.

### Tipografia

Archivo variável (expandida e pesada nos títulos), Instrument Serif itálica nos acentos e Geist Mono nos números e rótulos (`src/app/layout.tsx`, variáveis em `src/styles/base.css`).

## Editar sabores

Tudo fica em `src/data/flavors.ts`:
- textos e valores nutricionais;
- cores da interface de cada sabor (`can`, `bg`, `glow`);
- `drop`, a data da novidade.

`SAGA_IDS` define quais sabores saem da mão na hero. A foto de cada sabor é `public/images/cans/<id>.webp`, com uma cópia menor em `cans/sm/<id>.webp`. Para adicionar um sabor, coloque as duas fotos recortadas, com fundo transparente e a lata ocupando toda a altura.

Os valores nutricionais são **aproximados** (lata de 473 ml) e servem apenas de referência visual.

## Imagens

- `public/images/cans/` traz as fotos reais das latas: fotos de produto encontradas no Pinterest, recortadas (ISNet) e ampliadas com IA (Real-ESRGAN). São imagens da marca e servem apenas para este conceito, sem fins comerciais.
- `public/images/hero/` traz camadas derivadas de `referencia/nazuna.png` depois de ampliada 4× com IA:
  - `nazuna-fg*.webp`: ela recortada (usada como imagem estática quando não há WebGL);
  - `nazuna-body*.webp`: ela recortada **sem a mão do "V"**, com o que ficava atrás da mão preenchido;
  - `nazuna-hand.webp`: só a mão, que gira por cima do corpo;
  - `nazuna-bg.webp`: o fundo sem ela;
  - `nazuna.webp`: a ilustração inteira, usada como imagem de compartilhamento;
  - `nazuna-face.webp`: o rosto.
- `nazuna-fg`, `nazuna-bg` e as latas foram geradas com ferramentas fora do projeto. `scripts/prepare-assets.mjs` é o pipeline antigo e não gera as camadas novas.
- O rig está em `scripts/rig/`:
  - `eyeseg.mjs` mede as pálpebras. Ele gera as curvas que vão para `EYES` em `live.ts`.
  - `hand.mjs` gera a máscara da mão.
  - `layers.mjs` gera `nazuna-hand` e `nazuna-body*` e imprime a caixa que vai para `HAND.box` em `live.ts`.
- `public/images/photos/` tem fotos reais do Wikimedia Commons (CC BY / CC BY-SA). A autoria e a licença de cada uma estão em `src/data/credits.ts` e aparecem no rodapé ("Créditos das imagens"). Mantenha esses créditos se publicar.
- `public/brand/` tem o logo da Monster (arquivo do Wikimedia Commons).

## Scripts de verificação (dev)

- `node scripts/shots.mjs <saida> desktop|mobile` tira capturas de tela de várias etapas da rolagem, usando o Chrome instalado. Para escolher as etapas, use `SHOTS="t0,t1.4,nazuna"`. Para abrir também o modal, use `MODAL=1`.
- `node scripts/interact.mjs <saida>` testa o filtro, a busca, adicionar ao pack e a gaveta.

## Aviso

Projeto conceito de fã, sem fins comerciais e sem afiliação com a Monster Beverage Corporation, a Shogakukan ou a autora de *Yofukashi no Uta* (Kotoyama). As marcas pertencem aos seus titulares. Não publique como se fosse um site oficial.
