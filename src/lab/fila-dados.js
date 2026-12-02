// Dados da fila de diagnósticos.
// Com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.local: grava e lê no Supabase (supabase/diagnosticos.sql).
// Sem elas: modo demonstração, tudo no localStorage deste navegador (para testar a fila antes de conectar).
import { createClient } from '@supabase/supabase-js';

const URL_SB = import.meta.env.VITE_SUPABASE_URL;
const CHAVE_SB = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const demo = !(URL_SB && CHAVE_SB);
const sb = demo ? null : createClient(URL_SB, CHAVE_SB);

export const PRIORIDADE = { 'O quanto antes': 1, 'Nos próximos meses': 2, 'Só estou pesquisando': 3 };
export const prioridadeDe = (prazo) => PRIORIDADE[prazo] ?? 3;

// ---------- modo demonstração ----------
const CHAVE_LOCAL = 'sewzeh-fila-demo';
const leLocal = () => { try { return JSON.parse(localStorage.getItem(CHAVE_LOCAL)) ?? []; } catch { return []; } };
const gravaLocal = (lista) => { try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(lista)); } catch { /* sem armazenamento */ } };

// ---------- site: grava um diagnóstico ----------
export async function salvarDiagnostico(d) {
  const linha = {
    nome: d.nome, empresa: d.empresa, whatsapp: d.whatsapp || null,
    negocio: d.negocio, tamanho: d.tamanho, dores: d.dores, detalhe: d.detalhe || null, prazo: d.prazo,
  };
  if (demo) {
    const agora = new Date().toISOString();
    gravaLocal([...leLocal(), { ...linha, id: crypto.randomUUID(), criado_em: agora, atualizado_em: agora,
      prioridade: prioridadeDe(d.prazo), status: 'fila', nota: null }]);
    return;
  }
  const { error } = await sb.from('diagnosticos').insert(linha);
  if (error) throw error;
}

// ---------- painel ----------
export async function sessao() {
  if (demo) return { email: 'modo demonstração' };
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

export async function entrar(email, senha) {
  const { error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) throw error;
}

export async function sair() { if (!demo) await sb.auth.signOut(); }

const ordena = (a, b) => a.prioridade - b.prioridade || a.criado_em.localeCompare(b.criado_em);

export async function listar() {
  if (demo) return leLocal().sort(ordena);
  const { data, error } = await sb.from('diagnosticos').select('*')
    .order('prioridade', { ascending: true }).order('criado_em', { ascending: true });
  if (error) throw error;
  return data;
}

export async function atualizar(id, campos) {
  if (demo) {
    gravaLocal(leLocal().map((d) => (d.id === id ? { ...d, ...campos, atualizado_em: new Date().toISOString() } : d)));
    return;
  }
  const { error } = await sb.from('diagnosticos').update(campos).eq('id', id);
  if (error) throw error;
}

export async function apagar(id) {
  if (demo) { gravaLocal(leLocal().filter((d) => d.id !== id)); return; }
  const { error } = await sb.from('diagnosticos').delete().eq('id', id);
  if (error) throw error;
}

// avisa o painel quando entra diagnóstico novo (Realtime no Supabase; evento 'storage' no modo demonstração)
export function aoMudar(fn) {
  if (demo) { window.addEventListener('storage', (e) => { if (e.key === CHAVE_LOCAL) fn(); }); return; }
  sb.channel('fila').on('postgres_changes', { event: '*', schema: 'public', table: 'diagnosticos' }, fn).subscribe();
}
