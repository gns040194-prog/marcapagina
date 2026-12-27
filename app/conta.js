// Marcapágina, Etapa 2: conta com Google para guardar a estante e abrir em outro aparelho.
// A biblioteca do Supabase só carrega para quem entra ou já entrou, para o app continuar leve.
import { SUPABASE_URL, SUPABASE_CHAVE } from "./config.js";

const BIBLIOTECA = "vendor/supabase-2.121.0.js";
const REF = new URL(SUPABASE_URL).hostname.split(".")[0];
const CHAVE_SESSAO = `sb-${REF}-auth-token`;

let cliente = null;
let abrindo = null;
let usuario = null;

function sessaoGuardada() {
  try { return !!localStorage.getItem(CHAVE_SESSAO); } catch { return false; }
}
function parametros() { return new URLSearchParams(location.search); }
export function voltandoDoGoogle() { const p = parametros(); return p.has("code") || p.has("error"); }

function carregarScript(src) {
  return new Promise((ok, falha) => {
    if (window.supabase) return ok();
    const s = document.createElement("script");
    s.src = src; s.async = true;
    s.onload = () => ok(); s.onerror = () => falha(new Error("biblioteca"));
    document.head.appendChild(s);
  });
}

function abrirCliente() {
  if (cliente) return Promise.resolve(cliente);
  if (!abrindo) {
    abrindo = carregarScript(BIBLIOTECA).then(() => {
      cliente = window.supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE, {
        auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
      cliente.auth.onAuthStateChange((_evento, sessao) => { usuario = sessao?.user || null; });
      return cliente;
    }).catch((e) => { abrindo = null; throw e; });
  }
  return abrindo;
}

function limparEndereco() {
  if (location.search) history.replaceState(null, "", location.pathname + location.hash);
}

// Devolve { usuario, erro }. Só abre a biblioteca se há sessão guardada ou se a pessoa voltou do Google.
export async function iniciarConta() {
  const voltou = voltandoDoGoogle();
  const erroGoogle = parametros().get("error_description") || parametros().get("error");
  if (!voltou && !sessaoGuardada()) return { usuario: null, erro: null };
  try {
    const c = await abrirCliente();
    const { data } = await c.auth.getSession();
    usuario = data.session?.user || null;
  } catch { usuario = null; }
  if (voltou) limparEndereco();
  return { usuario, erro: voltou && !usuario ? erroGoogle || "sem sessão" : null };
}

export function usuarioAtual() { return usuario; }

export function nomeDe(u) {
  const m = u?.user_metadata || {};
  return (m.full_name || m.name || u?.email || "").trim();
}

export async function entrarComGoogle() {
  const c = await abrirCliente();
  const { error } = await c.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: location.origin + location.pathname },
  });
  if (error) throw error;
}

export async function sairDaConta() {
  const c = await abrirCliente();
  await c.auth.signOut({ scope: "local" });
  usuario = null;
}

export async function apagarConta() {
  const c = await abrirCliente();
  const { error } = await c.rpc("apagar_minha_conta");
  if (error) throw error;
  await c.auth.signOut({ scope: "local" }).catch(() => {});
  usuario = null;
}

// ---------- livros na conta ----------
export async function livrosDaConta() {
  const c = await abrirCliente();
  const { data, error } = await c.from("livros").select("id,dados,atualizado");
  if (error) throw error;
  return data.map((r) => ({ ...r.dados, id: r.id, atualizado: r.dados?.atualizado || r.atualizado }));
}

export async function enviarLivros(lista) {
  const userId = usuario?.id;
  if (!lista.length) return;
  if (!userId) throw new Error("sem-conta"); // saiu durante a sincronia: nada é marcado como sincronizado
  const c = await abrirCliente();
  const linhas = lista.map((l) => ({ user_id: userId, id: l.id, dados: l, atualizado: l.atualizado || new Date().toISOString() }));
  const { error } = await c.from("livros").upsert(linhas, { onConflict: "user_id,id" });
  if (error) throw error;
}

export async function tirarDaConta(ids) {
  const userId = usuario?.id;
  if (!ids.length) return;
  if (!userId) throw new Error("sem-conta"); // saiu durante a sincronia: a remoção continua pendente
  const c = await abrirCliente();
  const { error } = await c.from("livros").delete().eq("user_id", userId).in("id", ids);
  if (error) throw error;
}

// Junta a estante do aparelho com a da conta.
// sincronizados: ids que já estiveram na conta; se sumiram de lá, foram tirados em outro aparelho.
// removidos: ids tirados neste aparelho e que ainda precisam sair da conta.
export function juntar(locais, daConta, sincronizados, removidos) {
  // Um livro que está no aparelho não está mais pendente de remoção (foi adicionado de novo).
  const noAparelho = new Set(locais.map((l) => l.id));
  const sinc = new Set(sincronizados), rem = new Set(removidos.filter((id) => !noAparelho.has(id)));
  const conta = new Map(daConta.map((l) => [l.id, l]));
  const final = new Map();
  const enviar = [];
  let novosDoAparelho = 0;
  for (const l of locais) {
    const r = conta.get(l.id);
    if (!r) {
      if (sinc.has(l.id)) continue; // tirado em outro aparelho
      final.set(l.id, l); enviar.push(l); novosDoAparelho++;
    } else if ((l.atualizado || "") > (r.atualizado || "")) {
      final.set(l.id, l); enviar.push(l);
    } else final.set(l.id, r);
  }
  for (const r of daConta) if (!final.has(r.id) && !rem.has(r.id)) final.set(r.id, r);
  const lista = [...final.values()].sort((a, b) => (b.atualizado || "").localeCompare(a.atualizado || ""));
  const tirar = [...rem].filter((id) => conta.has(id));
  return { lista, enviar, tirar, novosDoAparelho };
}
