// Seção Open Source: lê os itens escolhidos em /portfolio.json e completa com dados do GitHub
// (título e status do PR, descrição/linguagem/estrelas do repositório). Guarda por 1 h no sessionStorage
// para não estourar o limite da API sem login (60 pedidos/hora por IP). Se a API falhar, mostra o básico.

const API = 'https://api.github.com';
const MAX = 4;
const CACHE_MS = 60 * 60 * 1000;

const STATUS = {
  merged: { texto: 'Aceito', classe: 'aceito' },
  open: { texto: 'Em revisão', classe: 'aberto' },
  draft: { texto: 'Rascunho', classe: 'aberto' },
  closed: { texto: 'Fechado', classe: 'fechado' },
};

async function github(caminho) {
  const chave = `gh:${caminho}`;
  try {
    const salvo = JSON.parse(sessionStorage.getItem(chave) || 'null');
    if (salvo && Date.now() - salvo.t < CACHE_MS) return salvo.d;
  } catch { /* cache corrompido: busca de novo */ }
  const r = await fetch(API + caminho, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  const d = await r.json();
  try { sessionStorage.setItem(chave, JSON.stringify({ t: Date.now(), d })); } catch { /* sem espaço: segue sem cache */ }
  return d;
}

const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto; // sempre textContent: nada do GitHub vira HTML
  return e;
};

function item({ href, topo, titulo, desc, selo }) {
  const li = el('li', 'hl-oss__item');
  const a = el('a');
  a.href = href; a.target = '_blank'; a.rel = 'noopener';
  const cab = el('span', 'hl-oss__topo');
  cab.append(el('span', 'hl-oss__repo', topo));
  if (selo) cab.append(el('span', `hl-oss__selo hl-oss__selo--${selo.classe}`, selo.texto));
  a.append(cab, el('span', 'hl-oss__titulo', titulo));
  if (desc) a.append(el('span', 'hl-oss__desc', desc));
  li.append(a);
  return li;
}

async function cartaoPR(ref) {
  const m = /^([\w.-]+)\/([\w.-]+)#(\d+)$/.exec(ref.trim());
  if (!m) return null;
  const [, dono, repo, num] = m;
  const href = `https://github.com/${dono}/${repo}/pull/${num}`;
  try {
    const pr = await github(`/repos/${dono}/${repo}/pulls/${num}`);
    const estado = pr.merged_at ? 'merged' : pr.state === 'open' ? (pr.draft ? 'draft' : 'open') : 'closed';
    return item({ href: pr.html_url || href, topo: `${dono}/${repo} · #${num}`, titulo: pr.title, selo: STATUS[estado] });
  } catch {
    return item({ href, topo: `${dono}/${repo}`, titulo: `Pull request #${num}` });
  }
}

async function cartaoProjeto(ref) {
  const m = /^([\w.-]+)\/([\w.-]+)$/.exec(ref.trim());
  if (!m) return null;
  const [, dono, repo] = m;
  const href = `https://github.com/${dono}/${repo}`;
  try {
    const r = await github(`/repos/${dono}/${repo}`);
    const extra = [r.language, r.stargazers_count ? `★ ${r.stargazers_count}` : ''].filter(Boolean).join(' · ');
    return item({ href: r.html_url || href, topo: extra || 'Projeto', titulo: r.name, desc: r.description || '' });
  } catch {
    return item({ href, topo: 'Projeto', titulo: repo });
  }
}

async function preenche(lista, refs, fazCartao) {
  if (!lista || !Array.isArray(refs) || !refs.length) return; // mantém o texto de "a caminho"
  const cartoes = (await Promise.all(refs.slice(0, MAX).map(fazCartao))).filter(Boolean);
  if (cartoes.length) lista.replaceChildren(...cartoes);
}

export async function openSource() {
  const secao = document.querySelector('.hl-oss');
  if (!secao) return;
  let dados;
  try {
    const r = await fetch('/portfolio.json', { cache: 'no-cache' });
    dados = await r.json();
  } catch { return; }
  await Promise.all([
    preenche(secao.querySelector('[data-oss="prs"]'), dados.pullRequests, cartaoPR),
    preenche(secao.querySelector('[data-oss="projetos"]'), dados.projetos, cartaoProjeto),
  ]);
}
