// Painel da fila de diagnósticos. Tudo que veio do formulário entra como textContent (nunca innerHTML).
import '@fontsource/anton/400.css';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/mona-sans/standard.css';
import '@fontsource/instrument-serif/400.css';
import '../styles/tokens.css';
import './hero-lab.css';
import './fila.css';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { demo, sessao, entrar, sair, listar, atualizar, apagar, aoMudar, salvarDiagnostico } from './fila-dados.js';

gsap.registerPlugin(CustomEase);
CustomEase.create('sewzeh', '0.65,0.05,0,1');
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const DIA = 24 * 60 * 60 * 1000;

let itens = [];
let aba = 'fila';

// ---------- ajudantes ----------
function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f);
  return n;
}

function espera(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return `há ${d} dia${d > 1 ? 's' : ''}`;
}
const atrasado = (d) => d.status === 'fila' && d.prioridade === 1 && Date.now() - new Date(d.criado_em).getTime() > DIA;

const ROTULO_PRIO = { 1: 'Prioridade 1', 2: 'Prioridade 2', 3: 'Prioridade 3' };

function linkWhats(numero) {
  let dig = String(numero).replace(/\D/g, '');
  if (!dig) return null;
  if (dig.length <= 11) dig = '55' + dig;
  return `https://wa.me/${dig}`;
}

// ---------- ações ----------
async function muda(id, campos) {
  try { await atualizar(id, campos); await carrega(); }
  catch (e) { mostraErro('Não consegui atualizar: ' + (e.message || e)); }
}

function botaoApagar(id) {
  const b = el('button', { class: 'fl-btn fl-btn--perigo', type: 'button', text: 'Apagar' });
  let timer;
  b.addEventListener('click', async () => {
    if (!b.dataset.confirma) {
      b.dataset.confirma = '1';
      b.textContent = 'Confirmar?';
      timer = setTimeout(() => { delete b.dataset.confirma; b.textContent = 'Apagar'; }, 3000);
      return;
    }
    clearTimeout(timer);
    try { await apagar(id); await carrega(); } catch (e) { mostraErro('Não consegui apagar: ' + (e.message || e)); }
  });
  return b;
}

function acoes(d) {
  const b = (texto, fn, classe = 'fl-btn') => el('button', { class: classe, type: 'button', text: texto, onclick: fn });
  const lista = [];
  const zap = d.whatsapp && linkWhats(d.whatsapp);
  if (zap) lista.push(el('a', { class: 'fl-btn fl-btn--linha', href: zap, target: '_blank', rel: 'noopener', text: 'WhatsApp' }));
  if (d.status === 'fila') lista.push(b('Atender', () => muda(d.id, { status: 'atendimento' })));
  if (d.status === 'atendimento') {
    lista.push(b('Voltar à fila', () => muda(d.id, { status: 'fila' }), 'fl-btn fl-btn--linha'));
    lista.push(b('Resolver', () => muda(d.id, { status: 'resolvido' })));
  }
  if (d.status === 'resolvido') {
    lista.push(b('Reabrir', () => muda(d.id, { status: 'atendimento' }), 'fl-btn fl-btn--linha'));
    lista.push(botaoApagar(d.id));
  }
  return el('div', { class: 'fl-card__acoes' }, lista);
}

function card(d, pos) {
  const nota = d.status !== 'fila'
    ? el('textarea', { class: 'fl-nota', placeholder: 'Anotações do atendimento (salva ao sair do campo)', 'aria-label': `Anotações sobre ${d.nome}`,
      onchange: (e) => muda(d.id, { nota: e.target.value.trim() || null }) })
    : null;
  if (nota) nota.value = d.nota ?? '';
  return el('li', { class: `fl-card${atrasado(d) ? ' fl-card--atraso' : ''}`, 'data-id': d.id },
    el('span', { class: 'fl-card__pos', text: d.status === 'fila' ? `#${pos}` : '' }),
    el('div', { class: 'fl-card__corpo' },
      el('div', { class: 'fl-card__linha' },
        el('span', { class: `fl-prio fl-prio--${d.prioridade}`, text: ROTULO_PRIO[d.prioridade] }),
        el('span', { class: 'fl-card__meta', text: d.prazo }),
        el('span', { class: 'fl-espera', text: (atrasado(d) ? 'Atrasado · ' : '') + `chegou ${espera(d.criado_em)}`, title: new Date(d.criado_em).toLocaleString('pt-BR') }),
      ),
      el('p', { class: 'fl-card__nome' }, d.nome, ' ', el('small', { text: `· ${d.empresa}` })),
      el('span', { class: 'fl-card__meta', text: `${d.negocio} · ${d.tamanho}${d.whatsapp ? ' · ' + d.whatsapp : ''}` }),
      d.dores?.length ? el('ul', { class: 'fl-tags' }, d.dores.map((t) => el('li', { text: t }))) : null,
      d.detalhe ? el('p', { class: 'fl-card__detalhe', text: d.detalhe }) : null,
    ),
    acoes(d),
    nota,
  );
}

// ---------- tela ----------
function contadores() {
  const n = {
    fila: itens.filter((d) => d.status === 'fila').length,
    p1: itens.filter((d) => d.status === 'fila' && d.prioridade === 1).length,
    atraso: itens.filter(atrasado).length,
    atendimento: itens.filter((d) => d.status === 'atendimento').length,
    resolvido: itens.filter((d) => d.status === 'resolvido').length,
  };
  document.querySelectorAll('[data-n]').forEach((s) => { s.textContent = n[s.dataset.n]; });
}

function desenha(anima = false) {
  contadores();
  const lista = $('.fl-lista');
  const daAba = itens.filter((d) => d.status === aba);
  if (aba === 'resolvido') daAba.sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em));
  lista.replaceChildren(...daAba.map((d, i) => card(d, i + 1)));
  $('.fl-vazio').hidden = daAba.length > 0;
  if (anima && !reduz) gsap.from(lista.children, { y: 24, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'sewzeh' });
}

function mostraErro(msg) {
  const p = $('.fl-erro--lista');
  p.textContent = msg; p.hidden = false;
  setTimeout(() => { p.hidden = true; }, 6000);
}

async function carrega(anima = false) {
  try { itens = await listar(); desenha(anima); }
  catch (e) { mostraErro('Não consegui carregar a fila: ' + (e.message || e)); }
}

document.querySelectorAll('[data-aba]').forEach((b) => b.addEventListener('click', () => {
  aba = b.dataset.aba;
  document.querySelectorAll('[data-aba]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  desenha(true);
}));

// ---------- modo demonstração: exemplos claramente fictícios ----------
const EXEMPLOS = [
  { nome: 'Exemplo A', empresa: 'Loja Fictícia', negocio: 'Comércio / varejo', tamanho: '2 a 10 pessoas', dores: ['Planilhas e relatórios feitos à mão'], detalhe: 'Exemplo de demonstração.', prazo: 'O quanto antes' },
  { nome: 'Exemplo B', empresa: 'Transportadora Fictícia', negocio: 'Logística / transporte', tamanho: '11 a 50 pessoas', dores: ['Juntar arquivos e dados de vários lugares', 'Acompanhar indicadores e metas'], detalhe: '', prazo: 'Nos próximos meses' },
  { nome: 'Exemplo C', empresa: 'Clínica Fictícia', negocio: 'Saúde', tamanho: 'Só eu', dores: ['Atendimento no WhatsApp'], detalhe: '', prazo: 'Só estou pesquisando' },
  { nome: 'Exemplo D', empresa: 'Fábrica Fictícia', negocio: 'Indústria', tamanho: 'Mais de 50 pessoas', dores: ['Controle de pedidos e estoque'], detalhe: '', prazo: 'O quanto antes' },
];
$('[data-exemplos]').addEventListener('click', async () => {
  for (const ex of EXEMPLOS) await salvarDiagnostico(ex);
  await carrega(true);
});
$('[data-limpar]').addEventListener('click', async () => {
  for (const d of itens) await apagar(d.id);
  await carrega();
});

// ---------- entrar / sair ----------
async function abrePainel(usuario) {
  $('.fl-entrar').hidden = true;
  $('.fl-painel').hidden = false;
  $('[data-quem]').textContent = usuario.email;
  $('[data-sair]').hidden = demo;
  $('.fl-demo').hidden = !demo;
  await carrega(true);
  aoMudar(() => carrega());
  setInterval(() => desenha(), 60000); // atualiza "há X min" e os atrasos
}

$('.fl-entrar__form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, erro = $('.fl-erro', f);
  erro.hidden = true;
  try {
    await entrar(f.email.value.trim(), f.senha.value);
    abrePainel(await sessao());
  } catch (err) {
    erro.textContent = 'Não entrou: ' + (err.message || err);
    erro.hidden = false;
  }
});
$('[data-sair]').addEventListener('click', async () => { await sair(); location.reload(); });

const usuario = await sessao();
if (usuario) abrePainel(usuario);
else $('.fl-entrar').hidden = false;
