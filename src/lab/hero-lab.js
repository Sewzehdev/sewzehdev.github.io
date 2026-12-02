// Site da Sewzeh: Canvas 2D + GSAP + Lenis.
// Peças: (1) rastro de "cacos" no mouse que mostra uma 2ª camada do retrato e clareia o fundo;
// (2) curvas de nível no fundo; (3) faixa sticky: tema claro→escuro, foto vira card, marquee de 2 linhas
// em sentidos opostos, assinatura desenhada; (4) cortina de entrada/transição; easing 0.65,0.05,0,1.
import '@fontsource/anton/400.css';
import '@fontsource-variable/caveat/wght.css';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/mona-sans/standard.css';
import '@fontsource/instrument-serif/400.css';
import '../styles/tokens.css';
import './hero-lab.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { salvarDiagnostico, prioridadeDe } from './fila-dados.js';
import { openSource } from './opensource.js';

openSource();

gsap.registerPlugin(ScrollTrigger, CustomEase, SplitText);
CustomEase.create('sewzeh', '0.65,0.05,0,1');

const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
// celular e tablet: sem mouse, o rastro passeia sozinho e os canvases ficam mais leves (1x, 30 quadros/s)
// (?toque na URL força esse modo no computador, para testar)
const toque = matchMedia('(hover: none), (pointer: coarse)').matches || new URLSearchParams(location.search).has('toque');
const DPR = Math.min(window.devicePixelRatio || 1, toque ? 1 : 1.5);

// ---------- scroll suave ----------
let lenis = null;
if (!reduz) {
  lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ---------- tema (0 = Storm Grey, 1 = Matte Black) ----------
const tema = { t: 0 };
const corFundo = gsap.utils.interpolate('#717780', '#202020');
const corNav = gsap.utils.interpolate('#202020', '#ffffff');
const corMancha = gsap.utils.interpolate('rgba(255,255,255,0.16)', 'rgba(255,103,0,0.10)');
const aplicaTema = () => document.documentElement.style.setProperty('--hl-nav', corNav(tema.t));

// ---------- canvases ----------
const fundo = $('.hl-fundo');
const retrato = $('.hl-retrato');
const fctx = fundo.getContext('2d');
const rctx = retrato.getContext('2d');
const novo = () => document.createElement('canvas');
const mascara = novo(), mctx = mascara.getContext('2d');
const tmp = novo(), tctx = tmp.getContext('2d');
const corLinha = gsap.utils.interpolate('rgba(32,32,32,0.22)', 'rgba(255,103,0,0.16)');
const revela = novo();
let W = 0, H = 0;
let progresso = 0; // rolagem da hero, 0 a 1 (declarado aqui porque enquadra() já usa na montagem)

const img = new Image();
// data-retrato e data-retrato-dx no <body> trocam e deslocam a imagem (prévia da oferta); sem eles, tudo como antes
img.src = document.body.dataset.retrato || '/img/sewzeh-retrato.webp';
const RETRATO_DX = Number(document.body.dataset.retratoDx) || 0;
let revelaX = 0;

function enquadra() {
  const r = img.naturalWidth / img.naturalHeight;
  let h = H * 0.92, w = h * r;
  if (w > W * 0.92) { w = W * 0.92; h = w / r; }
  // deslocado na hero aberta (só em tela larga); volta ao centro enquanto a janela vira card
  const fecha = RETRATO_DX ? gsap.utils.clamp(0, 1, progresso / 0.3) : 0;
  const dx = RETRATO_DX && W >= 1000 ? RETRATO_DX * W * (1 - fecha) : 0;
  return { x: (W - w) / 2 + dx, y: (H - h) * (1 - fecha) + (H * 0.39 - h / 2) * fecha, w, h };
}

// curvas de nível: marching squares sobre um campo de senos que anda devagar (t), como água,
// com uma ondulação suave em volta do mouse (onda) que se desfaz quando ele para
const onda = { x: -9999, y: -9999, forca: 0 };
const campo = (x, y, t) => {
  let v = Math.sin(x * 0.0045 + t * 0.13 + Math.sin(y * 0.0031 + t * 0.09) * 1.8) *
      Math.cos(y * 0.0052 - t * 0.11 + Math.sin(x * 0.0023 + 1.3 + t * 0.07) * 2.1) +
    0.45 * Math.sin((x - y) * 0.0027 + 0.7 + t * 0.17) + 0.25 * Math.cos(x * 0.011 + y * 0.007 - t * 0.21);
  if (onda.forca > 0.001) {
    const dx = x - onda.x, dy = y - onda.y;
    v += onda.forca * 0.35 * Math.exp(-(dx * dx + dy * dy) / 40000);
  }
  return v;
};
const CASOS = [[], [[3, 2]], [[2, 1]], [[3, 1]], [[0, 1]], [[0, 1], [3, 2]], [[0, 2]], [[3, 0]],
  [[3, 0]], [[0, 2]], [[3, 0], [1, 2]], [[0, 1]], [[3, 1]], [[2, 1]], [[3, 2]], []];
let grade = new Float32Array(0);

function desenhaTopo(g, cor, t) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.strokeStyle = cor; g.lineWidth = 1;
  const s = toque ? 18 : W < 760 ? 14 : 12, cols = Math.ceil(W / s) + 1, rows = Math.ceil(H / s) + 1;
  if (grade.length !== cols * rows) grade = new Float32Array(cols * rows);
  const f = grade;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) f[j * cols + i] = campo(i * s, j * s, t);
  g.beginPath();
  for (let lv = -1.5; lv <= 1.5; lv += 0.25) {
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = f[j * cols + i], b = f[j * cols + i + 1], c2 = f[(j + 1) * cols + i + 1], d = f[(j + 1) * cols + i];
      const caso = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c2 > lv ? 2 : 0) | (d > lv ? 1 : 0);
      if (!CASOS[caso].length) continue;
      const x = i * s, y = j * s, t = (p, q) => (lv - p) / (q - p);
      const borda = (e) => e === 0 ? [x + s * t(a, b), y] : e === 1 ? [x + s, y + s * t(b, c2)]
        : e === 2 ? [x + s * t(d, c2), y + s] : [x, y + s * t(a, d)];
      for (const [e1, e2] of CASOS[caso]) {
        const p1 = borda(e1), p2 = borda(e2);
        g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]);
      }
    }
  }
  g.stroke();
}

// a 2ª camada (o "capacete" do site original): retrato em laranja, casco ampliado, listras e 0/1
function montaRevela() {
  revela.width = W * DPR; revela.height = H * DPR;
  const r = revela.getContext('2d');
  r.setTransform(DPR, 0, 0, DPR, 0, 0);
  const { x, y, w, h } = enquadra();
  revelaX = x;
  r.filter ='grayscale(1) contrast(1.6) brightness(1.15)';
  r.drawImage(img, x, y, w, h);
  r.filter = 'none';
  r.globalCompositeOperation = 'multiply';
  r.fillStyle = '#ff6700';
  r.fillRect(0, 0, W, H);
  const k = 1.08;
  r.globalCompositeOperation = 'destination-in';
  r.drawImage(img, x - (w * (k - 1)) / 2, y - h * (k - 1), w * k, h * k);
  r.globalCompositeOperation = 'source-atop';
  r.save();
  r.translate(x + w / 2, y + h * 0.4);
  r.rotate(-0.6);
  r.fillStyle = '#202020';
  const fx = w * 0.06;
  for (let i = -14; i < 14; i++) if (i % 3 === 0) r.fillRect(i * fx * 1.4, -h, fx * 0.55, h * 2);
  r.restore();
  r.fillStyle = 'rgba(255,255,255,0.85)';
  r.font = `800 ${Math.max(9, Math.round(w * 0.024))}px "Manrope Variable", sans-serif`;
  const passo = w * 0.04;
  for (let yy = y; yy < H; yy += passo) for (let xx = x - w * 0.05; xx < x + w * 1.05; xx += passo) {
    if (Math.random() < 0.3) r.fillText(Math.random() < 0.5 ? '0' : '1', xx, yy);
  }
  r.globalCompositeOperation = 'source-over';
}

function dimensiona() {
  W = window.innerWidth; H = window.innerHeight;
  for (const c of [fundo, retrato, mascara, tmp]) { c.width = W * DPR; c.height = H * DPR; }
  if (img.complete && img.naturalWidth) montaRevela();
}

// ---------- rastro de cacos ----------
const alvo = { x: -999, y: -999 }, pos = { x: -999, y: -999 }, ult = { x: -999, y: -999 };
let cacos = [];
let entrou = false;

function forma(tam) {
  const n = 4 + ((Math.random() * 3) | 0), pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
    const r = tam * (0.5 + Math.random() * 0.7);
    pts.push(Math.cos(a) * r * 1.7, Math.sin(a) * r * 0.6);
  }
  return pts;
}

let dedo = false; // no toque: o dedo manda enquanto está na tela; solto, o rastro volta a passear
if (!reduz) {
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && !dedo) return;
    alvo.x = e.clientX; alvo.y = e.clientY;
    if (!entrou) { pos.x = ult.x = alvo.x; pos.y = ult.y = alvo.y; entrou = true; }
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    dedo = true;
    alvo.x = e.clientX; alvo.y = e.clientY;
  }, { passive: true });
  const solta = (e) => { if (e.pointerType === 'touch') dedo = false; };
  window.addEventListener('pointerup', solta, { passive: true });
  window.addEventListener('pointercancel', solta, { passive: true }); // o navegador pegou o gesto para rolar
}

// passeio automático do rastro sobre o rosto (só no toque, enquanto a hero está aberta)
function passeia(agora) {
  if (!toque || reduz || dedo || progresso > 0.2 || !img.naturalWidth) return;
  const { x, y, w, h } = enquadra();
  const cx = x + w / 2, cy = y + h * 0.38;
  alvo.x = cx + Math.sin(agora * 0.9) * w * 0.32 + Math.sin(agora * 2.3) * w * 0.05;
  alvo.y = cy + Math.sin(agora * 1.4 + 1) * h * 0.16;
  if (!entrou) { pos.x = ult.x = alvo.x; pos.y = ult.y = alvo.y; entrou = true; }
}

function geraCacos(agora) {
  pos.x += (alvo.x - pos.x) * 0.3;
  pos.y += (alvo.y - pos.y) * 0.3;
  const dx = pos.x - ult.x, dy = pos.y - ult.y, dist = Math.hypot(dx, dy);
  if (dist < 2) return;
  const ang = Math.atan2(dy, dx);
  const n = Math.ceil(dist / 18);
  const escala = Math.max(toque ? 0.7 : 0, Math.min(1, W / 1440) * 0.9 + 0.1);
  const tam = gsap.utils.clamp(30, 150, 30 + dist * 1.6) * escala;
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    cacos.push({ x: ult.x + dx * t, y: ult.y + dy * t, ang: ang + (Math.random() - 0.5) * 0.8,
      pts: forma(tam * (0.6 + Math.random() * 0.6)), nasc: agora, vida: 0.9 + Math.random() * 0.5 });
  }
  if (cacos.length > 400) cacos = cacos.slice(-400);
  ult.x = pos.x; ult.y = pos.y;
}

function desenhaMascara(agora) {
  mctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  mctx.clearRect(0, 0, W, H);
  cacos = cacos.filter((c) => agora - c.nasc < c.vida);
  for (const c of cacos) {
    const vida = (agora - c.nasc) / c.vida;
    mctx.globalAlpha = 1 - vida * vida;
    mctx.save();
    mctx.translate(c.x, c.y);
    mctx.rotate(c.ang);
    const s = 1 - vida * 0.4;
    mctx.scale(s, s);
    mctx.beginPath();
    mctx.moveTo(c.pts[0], c.pts[1]);
    for (let i = 2; i < c.pts.length; i += 2) mctx.lineTo(c.pts[i], c.pts[i + 1]);
    mctx.closePath();
    mctx.fillStyle = '#000';
    mctx.fill();
    mctx.restore();
  }
  mctx.globalAlpha = 1;
}

// pinta `fonte` só onde a máscara tem cacos, em `destino`
function mascarado(destino, pintaFonte, alfa = 1) {
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = 'source-over';
  tctx.clearRect(0, 0, tmp.width, tmp.height);
  pintaFonte(tctx);
  tctx.globalCompositeOperation = 'destination-in';
  tctx.drawImage(mascara, 0, 0);
  tctx.globalCompositeOperation = 'source-over';
  destino.globalAlpha = alfa;
  destino.drawImage(tmp, 0, 0);
  destino.globalAlpha = 1;
}

let quadro = 0;

function render() {
  if (!W) return;
  if (toque && (quadro++ & 1)) return; // 30 quadros/s nos canvases do celular
  const agora = performance.now() / 1000;
  passeia(agora);
  if (entrou) geraCacos(agora);
  desenhaMascara(agora);
  const temCacos = cacos.length > 0;

  // fundo
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  fctx.fillStyle = corFundo(tema.t);
  fctx.fillRect(0, 0, fundo.width, fundo.height);
  // a onda segue o mouse com atraso e some devagar quando ele para
  if (entrou && !reduz) {
    if (onda.x < -9000) { onda.x = alvo.x; onda.y = alvo.y; }
    const mexeu = Math.hypot(alvo.x - onda.x, alvo.y - onda.y);
    onda.x += (alvo.x - onda.x) * 0.035;
    onda.y += (alvo.y - onda.y) * 0.035;
    onda.forca += ((mexeu > 4 ? 1 : 0) - onda.forca) * 0.015;
  }
  desenhaTopo(fctx, corLinha(tema.t), reduz ? 0 : agora * 0.35);
  fctx.setTransform(1, 0, 0, 1, 0, 0);
  if (temCacos) mascarado(fctx, (g) => { g.fillStyle = corMancha(tema.t); g.fillRect(0, 0, tmp.width, tmp.height); });

  // retrato + 2ª camada
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  rctx.clearRect(0, 0, retrato.width, retrato.height);
  if (img.complete && img.naturalWidth) {
    const { x, y, w, h } = enquadra();
    rctx.drawImage(img, x * DPR, y * DPR, w * DPR, h * DPR);
    const forca = gsap.utils.clamp(0, 1, 1 - progresso * 5);
    if (temCacos && forca > 0) mascarado(rctx, (g) => g.drawImage(revela, (x - revelaX) * DPR, 0), forca);
  }
}

// ---------- assinatura ----------
const tracos = gsap.utils.toArray('.hl-assinatura path');
tracos.forEach((p) => { const l = p.getTotalLength(); p.style.strokeDasharray = l; p.style.strokeDashoffset = l; });

// ---------- faixa sticky (scroll) ----------
const tracosRecado = gsap.utils.toArray('.hl-recado__simbolo path');
tracosRecado.forEach((p) => { const l = p.getTotalLength(); p.style.strokeDasharray = l; p.style.strokeDashoffset = l; });
gsap.set('.hl-janela', { clipPath: 'inset(0% 0% 0% 0% round 0px)', backgroundColor: 'rgba(139,144,152,0)' });
gsap.set('.hl-retrato', { filter: 'grayscale(0) brightness(1)' });

// no celular o card fecha com margens laterais menores (em % da largura, senão vira uma tira)
const estreito = () => window.innerWidth < 760;
const CARD_1 = () => (estreito() ? 'inset(12% 5% 18% 5% round 14px)' : 'inset(14% 18% 16% 18% round 14px)');
const CARD_2 = () => (estreito() ? 'inset(22% 9% 30% 9% round 10px)' : 'inset(25% 33% 31% 33% round 10px)');

const rolagem = gsap.timeline({
  scrollTrigger: {
    trigger: '.hl-track', start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
    scrub: reduz ? true : 0.8,
    onUpdate: (s) => { progresso = s.progress; },
  },
});
rolagem
  .to(tema, { t: 1, duration: 0.35, ease: 'none', onUpdate: aplicaTema }, 0)
  .to('.hl-janela', { clipPath: CARD_1, duration: 0.35, ease: 'sewzeh' }, 0)
  .to('.hl-janela', { backgroundColor: 'rgba(139,144,152,1)', duration: 0.1, ease: 'none' }, 0)
  .to('.hl-retrato', { scale: 0.78, duration: 0.35, ease: 'sewzeh' }, 0)
  .to('.hl-ficha, .hl-dica', { autoAlpha: 0, duration: 0.1 }, 0)
  .to('.hl-janela', { clipPath: CARD_2, duration: 0.3, ease: 'sewzeh' }, 0.45)
  .to('.hl-retrato', { scale: 0.6, filter: 'grayscale(1) brightness(0.55)', duration: 0.3, ease: 'sewzeh' }, 0.45)
  .from('.hl-recado__simbolo', { scale: 0.6, rotate: -12, duration: 0.16 }, 0.52)
  .to(tracosRecado, { strokeDashoffset: 0, duration: 0.12, stagger: 0.04, ease: 'none' }, 0.52)
  .to(tracos, { strokeDashoffset: 0, duration: 0.3, stagger: 0.08, ease: 'none' }, 0.62);

// ---------- entrada ----------
// o símbolo da marca: os dois traços se desenham, um depois do outro
const simbolo = $('.hl-cortina__simbolo');
const tracosSimbolo = gsap.utils.toArray('.hl-cortina__simbolo path');
const escondeSimbolo = () => {
  tracosSimbolo.forEach((p) => { const l = p.getTotalLength(); gsap.set(p, { strokeDasharray: l, strokeDashoffset: l }); });
  gsap.set(simbolo, { scale: 0.85, rotate: -8, opacity: 1 });
};
escondeSimbolo();

function intro() {
  if (reduz) { gsap.set('.hl-cortina', { autoAlpha: 0 }); return; }
  lenis?.stop();
  gsap.timeline({ defaults: { ease: 'sewzeh' }, onComplete: () => lenis?.start() })
    .to(tracosSimbolo, { strokeDashoffset: 0, duration: 0.9, stagger: 0.22 }, 0.15)
    .to(simbolo, { scale: 1, rotate: 0, duration: 1.1 }, 0.15)
    .to(simbolo, { scale: 0.7, opacity: 0, duration: 0.6 }, '+=0.2')
    .to('.hl-cortina', { clipPath: 'inset(0% 0% 100% 0%)', duration: 1 }, '<0.1')
    .from('.hl-janela', { scale: 1.18, autoAlpha: 0, duration: 1.4 }, '<0.15')
    .from('.hl-nav > *', { y: -24, opacity: 0, stagger: 0.08, duration: 0.75 }, '<0.35')
    .from('.hl-ficha, .hl-dica', { y: 30, clipPath: 'inset(100% 0% 0% 0%)', duration: 0.75, stagger: 0.08 }, '<');
}

// ---------- transição de saída (no lugar da animação Rive do original) ----------
document.querySelectorAll('[data-transicao]').forEach((a) => a.addEventListener('click', (e) => {
  if (reduz || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  lenis?.stop();
  gsap.set('.hl-cortina', { autoAlpha: 1, clipPath: 'inset(100% 0% 0% 0%)' });
  escondeSimbolo();
  gsap.timeline({ defaults: { ease: 'sewzeh' }, onComplete: () => { location.href = a.href; } })
    .to('.hl-cortina', { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9 })
    .to(tracosSimbolo, { strokeDashoffset: 0, duration: 0.7, stagger: 0.15 }, '-=0.35')
    .to(simbolo, { scale: 1, rotate: 0, duration: 0.8 }, '<');
}));

// ---------- conteúdo depois da hero ----------
function conteudo() {
  ScrollTrigger.create({
    trigger: '.hl-conteudo', start: 'top 80px',
    toggleClass: { targets: '.hl-nav', className: 'hl-nav--fundo' },
  });

  // faixas das ferramentas: loop infinito; a rolagem acelera e inverte o sentido por um instante
  const faixas = gsap.utils.toArray('.hl-faixa').map((f) => {
    const ul = f.querySelector('ul');
    ul.innerHTML += ul.innerHTML;
    ul.querySelectorAll('li').forEach((li, i) => { if (i >= ul.children.length / 2) li.setAttribute('aria-hidden', 'true'); });
    const dir = Number(f.dataset.dir);
    return gsap.fromTo(ul, { xPercent: dir < 0 ? 0 : -50 }, { xPercent: dir < 0 ? -50 : 0, duration: 40, ease: 'none', repeat: -1 });
  });
  if (reduz) { faixas.forEach((t) => t.pause()); return; }

  ScrollTrigger.create({
    trigger: '.hl-ferramentas', start: 'top bottom', end: 'bottom top',
    onUpdate: (s) => {
      const v = gsap.utils.clamp(-6, 6, s.getVelocity() / 300);
      faixas.forEach((t) => gsap.to(t, { timeScale: 1 + Math.abs(v) * 2, duration: 0.2, overwrite: true,
        onComplete: () => gsap.to(t, { timeScale: 1, duration: 0.8, ease: 'power2.out' }) }));
    },
  });

  // objetivo: o texto acende palavra por palavra
  const manifesto = SplitText.create('.hl-manifesto', { type: 'words', wordsClass: 'hl-palavra' });
  gsap.to(manifesto.words, {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: '.hl-manifesto', start: 'top 80%', end: 'bottom 45%', scrub: 0.6 },
  });

  // títulos: linhas sobem de dentro de uma máscara
  gsap.utils.toArray('.hl-titulo, .hl-fecho__frase').forEach((el) => {
    const s = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'hl-linha' });
    gsap.from(s.lines, { yPercent: 110, duration: 1.1, stagger: 0.1, ease: 'sewzeh',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
  });

  gsap.utils.toArray('.hl-rotulo, .hl-sub, .hl-fecho .hl-btn, .hl-fecho__pe').forEach((el) => {
    gsap.from(el, { y: 24, opacity: 0, duration: 0.9, ease: 'sewzeh', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });

  // números contam do zero
  gsap.utils.toArray('.hl-numeros strong').forEach((el) => {
    const fim = parseInt(el.textContent, 10), resto = el.textContent.replace(/^\d+/, '');
    const n = { v: 0 };
    gsap.to(n, { v: fim, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      onUpdate: () => { el.textContent = Math.round(n.v) + resto; } });
  });

  gsap.from('.hl-passos li', { y: 40, opacity: 0, duration: 0.9, stagger: 0.08, ease: 'sewzeh',
    scrollTrigger: { trigger: '.hl-passos', start: 'top 85%', once: true } });

  gsap.from('.hl-proj', { y: 60, opacity: 0, duration: 1, stagger: 0.1, ease: 'sewzeh',
    scrollTrigger: { trigger: '.hl-lista', start: 'top 85%', once: true } });
  gsap.from('.hl-servicos li', { y: 20, opacity: 0, duration: 0.7, stagger: 0.04, ease: 'sewzeh',
    scrollTrigger: { trigger: '.hl-servicos', start: 'top 92%', once: true } });

  // projetos: a tela do projeto segue o mouse e troca deslizando
  const flutua = $('.hl-flutua'), trilho = $('.hl-flutua__trilho');
  const links = gsap.utils.toArray('.hl-proj a');
  links.forEach((a) => { const im = new Image(); im.src = a.dataset.img; im.alt = ''; trilho.appendChild(im); });
  const segueX = gsap.quickTo(flutua, 'x', { duration: 0.6, ease: 'power3' });
  const segueY = gsap.quickTo(flutua, 'y', { duration: 0.6, ease: 'power3' });
  const lista = $('.hl-lista');
  lista.addEventListener('pointermove', (e) => {
    segueX(e.clientX - flutua.offsetWidth / 2 + 120);
    segueY(e.clientY - flutua.offsetHeight / 2);
  });
  links.forEach((a, i) => a.addEventListener('pointerenter', () => {
    gsap.to(trilho, { yPercent: (-100 / links.length) * i, duration: 0.75, ease: 'sewzeh' });
  }));
  lista.addEventListener('pointerenter', (e) => {
    gsap.set(flutua, { x: e.clientX - flutua.offsetWidth / 2 + 120, y: e.clientY - flutua.offsetHeight / 2 });
    gsap.to(flutua, { clipPath: 'inset(0% 0% 0% 0% round 12px)', duration: 0.75, ease: 'sewzeh' });
  });
  let aberta = false;
  const fecha = () => {
    if (!aberta) return;
    aberta = false;
    gsap.to(flutua, { clipPath: 'inset(50% 50% 50% 50% round 12px)', duration: 0.5, ease: 'sewzeh', overwrite: true });
  };
  lista.addEventListener('pointerenter', () => { aberta = true; });
  lista.addEventListener('pointerleave', fecha);
  // rolar com o mouse parado tira a lista de baixo dele sem disparar pointerleave
  window.addEventListener('scroll', () => { if (aberta && !lista.matches(':hover')) fecha(); }, { passive: true });
}

// ---------- menu do contato (WhatsApp ou e-mail) ----------
{
  const botao = $('.hl-contato .hl-btn--linha');
  const menu = $('#hl-contato-menu');
  const abre = () => {
    botao.setAttribute('aria-expanded', 'true');
    menu.hidden = false;
    if (!reduz) {
      gsap.fromTo(menu, { clipPath: 'inset(0% 0% 100% 0% round 14px)', y: -8 },
        { clipPath: 'inset(0% 0% 0% 0% round 14px)', y: 0, duration: 0.6, ease: 'sewzeh', overwrite: true });
      gsap.fromTo(menu.children, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, delay: 0.1, ease: 'sewzeh' });
    }
  };
  const fecha = (foco = false) => {
    if (botao.getAttribute('aria-expanded') !== 'true') return;
    botao.setAttribute('aria-expanded', 'false');
    if (foco) botao.focus();
    if (reduz) { menu.hidden = true; return; }
    gsap.to(menu, { clipPath: 'inset(0% 0% 100% 0% round 14px)', duration: 0.4, ease: 'sewzeh', overwrite: true,
      onComplete: () => { menu.hidden = true; } });
  };
  botao.addEventListener('click', () => (botao.getAttribute('aria-expanded') === 'true' ? fecha() : abre()));
  document.addEventListener('click', (e) => { if (!e.target.closest('.hl-contato')) fecha(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecha(true); });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) fecha(); });
}

// ---------- diagnóstico: questionário curto → mensagem pronta no WhatsApp ----------
{
  const WHATS = import.meta.env.VITE_WHATSAPP; // vem do .env.local / segredo do GitHub, fora do código
  const TOTAL = 4;
  const dialogo = $('.hl-diag');
  const form = $('.hl-diag__form');
  const etapas = gsap.utils.toArray('.hl-diag__etapa');
  const btnSegue = $('.hl-diag__segue');
  const btnVolta = $('.hl-diag__volta');
  const rotuloPasso = $('.hl-diag__passo b');
  const barra = $('.hl-diag__barra i');
  const campoOutro = $('.hl-diag__outro');
  let atual = 1;

  const etapa = (n) => etapas[n - 1];
  const valor = (nome) => form.elements[nome]?.value?.trim() ?? '';
  const marcados = (nome) => [...form.querySelectorAll(`[name="${nome}"]:checked`)].map((i) => i.value);

  function valida(n) {
    let ok = true;
    if (n === 1) {
      for (const nome of ['nome', 'empresa']) {
        const vazio = !valor(nome);
        form.elements[nome].setAttribute('aria-invalid', String(vazio));
        if (vazio) ok = false;
      }
    }
    if (n === 2) ok = marcados('negocio').length > 0 && marcados('tamanho').length > 0;
    if (n === 3) ok = marcados('dor').length > 0;
    if (n === 4) ok = marcados('prazo').length > 0;
    etapa(n).querySelector('.hl-diag__erro').hidden = ok;
    return ok;
  }

  function mostra(n, sentido = 1) {
    const sai = etapa(atual), entra = etapa(n);
    atual = n;
    rotuloPasso.textContent = n;
    btnVolta.hidden = n === 1;
    btnSegue.textContent = n === TOTAL ? 'Abrir no WhatsApp' : 'Continuar';
    gsap.to(barra, { scaleX: n / TOTAL, duration: 0.6, ease: 'sewzeh' });
    const foca = () => entra.querySelector('input:not([type=radio]):not([type=checkbox]), textarea, input')?.focus({ preventScroll: true });
    if (sai === entra || reduz) { sai.hidden = true; entra.hidden = false; foca(); return; }
    gsap.to(sai, { x: -40 * sentido, opacity: 0, duration: 0.3, ease: 'power2.in', onComplete: () => {
      sai.hidden = true;
      entra.hidden = false;
      gsap.fromTo(entra, { x: 40 * sentido, opacity: 0 }, { x: 0, opacity: 1, duration: 0.6, ease: 'sewzeh' });
      gsap.fromTo(entra.querySelectorAll('.hl-chips label, .hl-campo'), { y: 14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, stagger: 0.03, ease: 'sewzeh' });
      foca();
    } });
  }

  function respostas() {
    const outro = marcados('negocio')[0] === 'Outro' && valor('negocio_outro');
    return {
      nome: valor('nome'), empresa: valor('empresa'), whatsapp: valor('whatsapp'),
      negocio: outro || marcados('negocio')[0], tamanho: marcados('tamanho')[0],
      dores: marcados('dor'), detalhe: valor('detalhe'), prazo: marcados('prazo')[0],
    };
  }

  function mensagem(r) {
    const linhas = [
      'Olá! Vim pelo site da Sewzeh e quero um diagnóstico.',
      `_Prioridade ${prioridadeDe(r.prazo)} · ${r.prazo}_`,
      '',
      `*Nome:* ${r.nome}`,
      `*Empresa:* ${r.empresa}`,
      `*Negócio:* ${r.negocio} (${r.tamanho})`,
      `*O que mais toma tempo:* ${r.dores.join('; ')}`,
    ];
    if (r.detalhe) linhas.push(`*O que se repete:* ${r.detalhe}`);
    return linhas.join('\n');
  }

  function abre() {
    form.reset();
    form.querySelectorAll('[aria-invalid]').forEach((c) => c.removeAttribute('aria-invalid'));
    form.querySelectorAll('.hl-diag__erro').forEach((e) => { e.hidden = true; });
    campoOutro.hidden = true;
    etapas.forEach((e, i) => { e.hidden = i !== 0; gsap.set(e, { clearProps: 'all' }); });
    atual = 1;
    mostra(1);
    gsap.set(barra, { scaleX: 1 / TOTAL });
    lenis?.stop();
    dialogo.showModal();
    form.elements.nome.focus();
    if (!reduz) gsap.fromTo(dialogo, { y: 40, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.7, ease: 'sewzeh' });
  }

  function fecha() {
    if (!dialogo.open) return;
    const fim = () => { dialogo.close(); lenis?.start(); };
    if (reduz) return fim();
    gsap.to(dialogo, { y: 30, opacity: 0, duration: 0.35, ease: 'power2.in', onComplete: fim });
  }

  document.querySelectorAll('[data-diagnostico]').forEach((a) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    abre();
  }));
  $('.hl-diag__fecha').addEventListener('click', fecha);
  dialogo.addEventListener('cancel', (e) => { e.preventDefault(); fecha(); });
  dialogo.addEventListener('click', (e) => { if (e.target === dialogo) fecha(); });
  btnVolta.addEventListener('click', () => mostra(atual - 1, -1));

  form.addEventListener('change', (e) => {
    if (e.target.name === 'negocio') {
      campoOutro.hidden = e.target.value !== 'Outro';
      if (!campoOutro.hidden) campoOutro.querySelector('input').focus();
    }
    if (e.target.matches('input')) etapa(atual).querySelector('.hl-diag__erro').hidden = true;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!valida(atual)) return;
    if (atual < TOTAL) return mostra(atual + 1);
    const r = respostas();
    // grava na fila sem esperar: o WhatsApp precisa abrir ainda dentro do clique (senão o navegador bloqueia a aba)
    salvarDiagnostico(r).catch((erro) => console.warn('[diagnóstico] não entrou na fila:', erro));
    window.open(`https://wa.me/${WHATS}?text=${encodeURIComponent(mensagem(r))}`, '_blank', 'noopener');
    fecha();
  });
}

// ---------- liga tudo ----------
let espera;
window.addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { dimensiona(); ScrollTrigger.refresh(); }, 150); });

dimensiona();
gsap.ticker.add(render);
Promise.all([document.fonts.ready, img.decode().catch(() => {})]).then(() => {
  montaRevela();
  conteudo();
  ScrollTrigger.refresh();
  intro();
});
