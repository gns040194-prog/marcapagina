// Marcapágina: estante no aparelho, busca e marcação com página.
// Etapa 3: adicionar pelo ISBN, digitado ou lido do código de barras.
// Sem conta, a estante fica no localStorage deste navegador. Com conta Google, ela também vai para o banco.
import { GOOGLE_BOOKS_KEY, VERSAO } from "./config.js";
import { isbn13 } from "./isbn.js";
import { iniciarConta, usuarioAtual, nomeDe, entrarComGoogle, sairDaConta, apagarConta, livrosDaConta, enviarLivros, tirarDaConta, juntar } from "./conta.js";

const CHAVE_ESTANTE = "marcapagina.estante.v1";
const CHAVE_NOTA = "marcapagina.nota-conta-fechada";
const CHAVE_SINC = "marcapagina.sincronizados";
const CHAVE_REMOVIDOS = "marcapagina.removidos";
const PRATELEIRAS = [["quero", "Quero ler"], ["lendo", "Lendo"], ["li", "Li"]];
const $app = document.getElementById("app");
const $folha = document.getElementById("folha");
const $aviso = document.getElementById("aviso");

// ---------- guardar ----------
let memoria = [];
function ler() {
  try { const t = localStorage.getItem(CHAVE_ESTANTE); return t ? JSON.parse(t) : []; } catch { return memoria; }
}
function gravarLocal(lista) {
  memoria = lista;
  try { localStorage.setItem(CHAVE_ESTANTE, JSON.stringify(lista)); } catch { /* sem espaço ou bloqueado: fica só na memória */ }
}
function gravar(lista) {
  gravarLocal(lista);
  if (usuarioAtual()) agendarSincronia();
}
function lerIds(chave) { try { return JSON.parse(localStorage.getItem(chave) || "[]"); } catch { return []; } }
function gravarIds(chave, ids) {
  try { localStorage.setItem(chave, JSON.stringify([...new Set(ids)])); return true; } catch { return false; }
}
// Remoções pendentes também ficam na memória, para não se perderem se o aparelho estiver sem espaço.
const removidosNaMemoria = new Set();
function pendentesDeRemocao() { return [...new Set([...lerIds(CHAVE_REMOVIDOS), ...removidosNaMemoria])]; }
function livro(id) { return ler().find((l) => l.id === id); }
function salvarLivro(l) {
  removidosNaMemoria.delete(l.id);
  const pend = lerIds(CHAVE_REMOVIDOS);
  if (pend.includes(l.id)) gravarIds(CHAVE_REMOVIDOS, pend.filter((id) => id !== l.id));
  const lista = ler().filter((x) => x.id !== l.id);
  l.atualizado = new Date().toISOString();
  lista.unshift(l);
  gravar(lista);
}
function tirarLivro(id) {
  if (usuarioAtual()) {
    removidosNaMemoria.add(id);
    gravarIds(CHAVE_REMOVIDOS, [...lerIds(CHAVE_REMOVIDOS), id]);
  }
  gravar(ler().filter((l) => l.id !== id));
}
function naEstante(isbn) { return isbn ? ler().find((l) => l.isbn === isbn) : null; }
function notaFechada() { try { return localStorage.getItem(CHAVE_NOTA) === "1"; } catch { return false; } }

// ---------- ajuda ----------
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const https = (u) => (typeof u === "string" && u.startsWith("https://") ? u : "");
const soDigitos = (v) => String(v ?? "").replace(/[^0-9Xx]/g, "").toUpperCase();
const inteiro = (v) => { const n = parseInt(String(v ?? "").replace(/\D/g, ""), 10); return Number.isFinite(n) && n > 0 ? n : null; };
const brasileiro = (isbn) => /^97(885|865)/.test(isbn || "");
const pct = (l) => (l.paginas ? Math.min(100, Math.round(((l.pagina || 0) / l.paginas) * 100)) : 0);
const autores = (l) => (l.autores || []).join(", ");
function novoId() { return "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

const svgBusca = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
const svgVoltar = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const svgPessoa = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
const svgGoogle = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.8-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.4 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';
const inicial = (u) => (nomeDe(u).charAt(0) || "?").toUpperCase();
const svgMais = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const svgCodigo = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M7 8v8M10.5 8v8M14 8v8M17 8v8"/></svg>';

function capa(l, classe = "") {
  const foto = https(l.capa);
  if (foto) return `<div class="capa foto ${classe}"><img src="${esc(foto)}" alt="" loading="lazy" onerror="this.parentNode.classList.remove('foto');this.remove()"></div>`;
  return `<div class="capa ${classe}" aria-hidden="true">${esc(l.titulo)}</div>`;
}

let timerAviso;
function avisar(html) {
  $aviso.innerHTML = html;
  $aviso.classList.add("on");
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => $aviso.classList.remove("on"), 4500);
}

function voltar(destino) {
  return `<a href="${destino}" class="icone voltar" aria-label="Voltar">${svgVoltar}</a>`;
}

// ---------- versão e aviso de teste ----------
function versaoCurta() {
  return VERSAO.startsWith("__") ? "local" : VERSAO.slice(0, 7);
}
// Mesma regra do Pós-Crédito: o selo de teste aparece só no navegador.
// Some no app instalado (tela cheia ou Play) e no iPhone e iPad.
function noIphoneOuIpad() {
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function appInstalado() {
  return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) ||
    navigator.standalone === true || document.referrer.startsWith("android-app://");
}
function seloTeste() {
  return noIphoneOuIpad() || appInstalado() ? "" : `<p class="selo-teste">Grátis, em fase de testes</p>`;
}

// ---------- Início ----------
let abaInicio = "quero";

function telaInicio() {
  const lista = ler();
  const u = usuarioAtual();
  const nota = u || notaFechada() ? "" : `<div class="nota"><div class="nota-texto"><span>Sua estante fica salva neste celular. Entre com o Google para abrir seus livros em qualquer aparelho.</span><button class="btn linha peq" style="align-self:flex-start" data-acao="abrir-entrar">Guardar na minha conta</button></div><button data-acao="fechar-nota" aria-label="Fechar aviso">×</button></div>`;
  const botaoConta = u
    ? `<a href="#/conta" class="avatar" aria-label="Sua conta">${esc(inicial(u))}</a>`
    : `<button class="icone" data-acao="abrir-entrar" aria-label="Entrar na sua conta">${svgPessoa}</button>`;
  const topo = `<header class="topo"><div class="marca"><img src="icons/icon-v1.svg" alt=""><h1>Marcapágina</h1></div><div class="topo-acoes">${botaoConta}<a href="#/buscar" class="icone" aria-label="Buscar livro">${svgBusca}</a></div></header>`;
  const fab = `<a href="#/buscar" class="fab" aria-label="Adicionar livro">${svgMais}</a>`;
  const sublu = `<p class="sublu">Marcapágina, por Sublu. Grátis, sem anúncios, e seus dados ficam com você.</p><p class="versao">versão ${esc(versaoCurta())}</p>`;

  if (!lista.length) {
    return topo + seloTeste() + nota + `
<section class="vazio">
<svg width="200" height="150" viewBox="0 0 200 150" role="img" aria-label="Estante vazia com uma fita marcadora">
<rect x="10" y="118" width="180" height="10" rx="3" fill="#2c2e38"/><rect x="10" y="58" width="180" height="8" rx="3" fill="#2c2e38"/>
<g fill="none" stroke="#3a3c48" stroke-width="2" stroke-dasharray="4 4"><rect x="28" y="20" width="22" height="38" rx="3"/><rect x="56" y="26" width="18" height="32" rx="3"/><rect x="80" y="76" width="24" height="42" rx="3"/><rect x="110" y="70" width="20" height="48" rx="3"/></g>
<path d="M150 66h16v62l-8-8-8 8z" fill="#8b5cf6"/></svg>
<h2>Sua estante começa aqui</h2>
<p>Busque um livro pelo título ou autor e marque como Quero ler, Lendo ou Li.</p>
<a href="#/buscar" class="btn">${svgBusca}Buscar meu primeiro livro</a>
<a href="#/adicionar" class="link">Não achou? Adicione à mão</a>
</section>
<section class="prateleiras">
<div><b>Quero ler</b><span>Os que você quer começar</span></div>
<div><b>Lendo</b><span>Anote a página onde parou</span></div>
<div><b>Li</b><span>Guarde quando terminou</span></div>
</section>` + sublu + fab;
  }

  const lendo = lista.filter((l) => l.status === "lendo");
  const blocoLendo = lendo.length ? `<section class="secao"><h2>Lendo agora</h2>${lendo.map((l) => `
<div class="secao">
<a href="#/livro/${esc(l.id)}" class="lendo">${capa(l, "")}
<div class="info"><div class="t">${esc(l.titulo)}</div><div class="s">${esc(autores(l))}</div>
${l.paginas ? `<div class="barra"><i style="width:${pct(l)}%"></i></div><div class="s">Página ${l.pagina || 0} de ${l.paginas} · ${pct(l)}%</div>` : `<div class="s">Toque para dizer quantas páginas o livro tem</div>`}
</div></a>
${l.paginas ? `<button class="btn linha peq" style="align-self:flex-start;min-height:44px" data-acao="mais10" data-id="${esc(l.id)}">+10 páginas</button>` : ""}
</div>`).join("")}</section>` : "";

  const daAba = lista.filter((l) => l.status === abaInicio);
  const abas = `<div class="abas" role="tablist">${PRATELEIRAS.map(([k, nome]) => `<button role="tab" aria-selected="${abaInicio === k}" data-acao="aba" data-aba="${k}">${nome} · ${lista.filter((l) => l.status === k).length}</button>`).join("")}</div>`;
  const grade = daAba.length
    ? `<div class="grade">${daAba.map((l) => `<a href="#/livro/${esc(l.id)}" aria-label="${esc(l.titulo)}">${capa(l)}<span>${esc(autores(l))}</span></a>`).join("")}</div>`
    : `<p class="prateleira-vazia">Nenhum livro aqui ainda.</p>`;

  return topo + seloTeste() + nota + blocoLendo + `<section class="secao">${abas}${grade}</section>` + sublu + fab;
}

// ---------- Buscar ----------
let busca = { termo: "", itens: [], estado: "inicio", erro: "" };

function telaBuscar() {
  let corpo = "";
  if (busca.estado === "carregando") corpo = `<p class="carregando">Buscando…</p>`;
  else if (busca.estado === "erro") corpo = `<p class="carregando">${esc(busca.erro)}</p>`;
  else if (busca.estado === "pronto") {
    corpo = `<div class="meta"><span>${busca.itens.length} ${busca.itens.length === 1 ? "resultado" : "resultados"}</span><span style="font-weight:600">powered by Google</span></div>`;
    corpo += busca.itens.length ? `<div class="secao">${busca.itens.map((r, i) => {
      const ja = naEstante(r.isbn);
      const thumb = https(r.thumb);
      const c = thumb ? `<div class="capa foto"><img src="${esc(thumb)}" alt="" loading="lazy"></div>` : `<div class="capa" aria-hidden="true">${esc(r.titulo)}</div>`;
      return `<div class="res">${c}<div class="info">
<div class="t" style="font-size:14.5px">${esc(r.titulo)}</div>
<div class="s" style="font-size:12.5px">${esc([r.autores.join(", "), [r.editora, r.ano].filter(Boolean).join(", ")].filter(Boolean).join(" · "))}</div>
${r.br ? `<span class="selo">Edição brasileira</span>` : ""}
<div class="acoes">${https(r.link) ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">Ver no Google Livros</a>` : "<span></span>"}
${ja ? `<a class="btn cinza peq" href="#/livro/${esc(ja.id)}">Na estante</a>` : `<button class="btn peq" data-acao="salvar" data-i="${i}">Salvar</button>`}</div>
</div></div>`;
    }).join("")}</div>` : `<p class="carregando">Nada encontrado com esse termo. Tente só o título, ou o ISBN.</p>`;
  }
  return `<div class="titulo">${voltar("#/")}<h1>Buscar livro</h1></div>
<form class="busca" data-form="busca" role="search">
<label for="q" style="position:absolute;left:-9999px">Título, autor ou ISBN</label>
<input id="q" name="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Título, autor ou ISBN" value="${esc(busca.termo)}">
<button class="icone" style="background:var(--escuro);width:48px;height:48px" aria-label="Buscar">${svgBusca}</button>
</form>
${corpo}
<div class="caixa"><b>Tem o livro na mão?</b><p>Aponte a câmera para o código de barras ou digite o ISBN da contracapa, que a gente acha a edição certa.</p><a href="#/isbn" class="link">Adicionar pelo ISBN</a></div>
<div class="caixa"><b>Não achou o seu livro?</b><p>Edições antigas, independentes ou de autor nem sempre estão na base. Você cadastra em um minuto e ele fica só na sua estante.</p><a href="#/adicionar" class="link">Adicionar à mão</a></div>
<p class="rodape">Ao salvar, o app busca a ficha da edição pelo ISBN em fontes abertas. A capa, a sinopse e as páginas que vêm do Google não são guardadas.</p>`;
}

async function buscar(termo) {
  termo = termo.trim();
  busca = { termo, itens: [], estado: termo ? "carregando" : "inicio", erro: "" };
  desenhar();
  if (!termo) return;
  const digitos = soDigitos(termo);
  const q = /^(\d{9}[\dX]|\d{13})$/.test(digitos) ? "isbn:" + digitos : termo;
  const url = "https://www.googleapis.com/books/v1/volumes?" + new URLSearchParams({ q, langRestrict: "pt", printType: "books", maxResults: "20", key: GOOGLE_BOOKS_KEY });
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    const itens = (d.items || []).map((it) => {
      const v = it.volumeInfo || {};
      const ids = v.industryIdentifiers || [];
      const i13 = (ids.find((x) => x.type === "ISBN_13") || {}).identifier || "";
      const i10 = (ids.find((x) => x.type === "ISBN_10") || {}).identifier || "";
      const isbn = soDigitos(i13 || i10);
      return {
        titulo: [v.title, v.subtitle].filter(Boolean).join(": ") || "Sem título",
        autores: v.authors || [], editora: v.publisher || "", ano: (v.publishedDate || "").slice(0, 4),
        isbn, br: brasileiro(isbn), link: (v.infoLink || "").replace(/^http:/, "https:"),
        thumb: ((v.imageLinks || {}).thumbnail || "").replace(/^http:/, "https:"),
      };
    });
    itens.sort((a, b) => Number(b.br) - Number(a.br));
    if (busca.termo !== termo) return;
    busca = { termo, itens, estado: "pronto", erro: "" };
  } catch (e) {
    if (busca.termo !== termo) return;
    busca = { termo, itens: [], estado: "erro", erro: navigator.onLine ? "A busca não respondeu agora. Tente de novo em instantes." : "Sem internet agora. A estante funciona, mas a busca precisa de conexão." };
  }
  desenhar();
}

// Ficha aberta pelo ISBN (BrasilAPI). O que vem do Google não é guardado.
async function fichaAberta(isbn) {
  if (!isbn) return null;
  try {
    const r = await fetch(`https://brasilapi.com.br/api/isbn/v1/${encodeURIComponent(isbn)}?providers=cbl,mercado-editorial,open-library`);
    if (!r.ok) return null;
    const d = await r.json();
    return {
      titulo: [d.title, d.subtitle].filter(Boolean).join(": "),
      autores: Array.isArray(d.authors) ? d.authors : [],
      editora: d.publisher || "", ano: d.year ? String(d.year) : "",
      paginas: inteiro(d.page_count), sinopse: d.synopsis || "",
    };
  } catch { return null; }
}

function capaAberta(isbn) {
  return new Promise((ok) => {
    if (!isbn) return ok(null);
    const url = `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`;
    const img = new Image();
    const t = setTimeout(() => ok(null), 6000);
    img.onload = () => { clearTimeout(t); ok(img.naturalWidth > 1 ? url : null); };
    img.onerror = () => { clearTimeout(t); ok(null); };
    img.src = url;
  });
}

async function salvarDoGoogle(i, botao) {
  const r = busca.itens[i];
  if (!r) return;
  botao.disabled = true;
  botao.textContent = "Salvando…";
  const [ficha, foto] = await Promise.all([fichaAberta(r.isbn), capaAberta(r.isbn)]);
  const base = {
    id: r.isbn || novoId(), isbn: r.isbn, status: "quero", pagina: 0, capa: foto,
    criado: new Date().toISOString(), fonte: ficha ? "aberta" : "voce",
  };
  if (ficha && ficha.titulo && ficha.paginas) {
    salvarLivro({ ...base, ...ficha });
    avisarSalvo(base.id);
    desenhar();
    return;
  }
  // Falta ficha ou falta número de páginas: a pessoa confere antes de salvar.
  abrirConferir({ ...base, ...(ficha || {}), titulo: (ficha && ficha.titulo) || r.titulo, autores: (ficha && ficha.autores.length) ? ficha.autores : r.autores, editora: (ficha && ficha.editora) || "", sinopse: (ficha && ficha.sinopse) || "" }, !ficha);
  botao.disabled = false;
  botao.textContent = "Salvar";
}

function avisarSalvo(id) {
  avisar(`<span>Salvo em Quero ler.</span><a href="#/livro/${esc(id)}">Abrir</a>`);
}

function abrirConferir(l, semFicha) {
  pendente = l;
  $folha.innerHTML = `<div class="fundo" data-acao="fechar-folha"><form class="folha" role="dialog" aria-modal="true" aria-label="Conferir livro" data-form="conferir">
<div class="alca"></div>
<h2>${semFicha ? "Confira os dados" : "Quantas páginas tem?"}</h2>
<p class="s" style="margin:0">${semFicha ? "Não achamos a ficha desta edição nas fontes abertas. Confira e salve: os dados ficam só na sua estante." : "A ficha desta edição não diz o número de páginas. Com ele dá para ver o seu progresso."}</p>
${semFicha ? `<label class="campo">Título<input name="titulo" required value="${esc(l.titulo)}"></label>
<label class="campo">Autor<input name="autor" value="${esc(autores(l))}"></label>` : ""}
<label class="campo">Total de páginas${semFicha ? "" : " (pode pular)"}<input name="paginas" inputmode="numeric" pattern="[0-9]*" placeholder="Ex.: 320" value="${l.paginas || ""}"></label>
<div class="dois"><button type="button" class="btn linha" data-acao="fechar-folha">Cancelar</button><button class="btn">Salvar</button></div>
</form></div>`;
  $folha.querySelector("input")?.focus();
}
let pendente = null;

// ---------- Adicionar pelo ISBN (Etapa 3) ----------
let isbnTela = { valor: "", estado: "inicio", erro: "", livro: null, camera: false, cameraErro: "" };
let cameraStream = null;
let cameraTimer = null;

function cameraDisponivel() {
  return "BarcodeDetector" in window && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

function telaIsbn() {
  const l = isbnTela.livro;
  const ja = l ? naEstante(l.isbn) : null;
  let corpo = "";
  if (isbnTela.estado === "carregando") corpo = `<p class="carregando">Buscando a edição…</p>`;
  else if (isbnTela.estado === "erro") corpo = `<p class="carregando">${esc(isbnTela.erro)}</p>`;
  else if (isbnTela.estado === "pronto" && l) {
    const foto = https(l.thumb) || https(l.capa);
    const c = foto ? `<div class="capa foto"><img src="${esc(foto)}" alt="" loading="lazy"></div>` : `<div class="capa" aria-hidden="true">${esc(l.titulo)}</div>`;
    corpo = `<div class="res">${c}<div class="info">
<div class="t" style="font-size:14.5px">${esc(l.titulo)}</div>
<div class="s" style="font-size:12.5px">${esc([autores(l), [l.editora, l.ano].filter(Boolean).join(", ")].filter(Boolean).join(" · "))}</div>
${brasileiro(l.isbn) ? `<span class="selo">Edição brasileira</span>` : ""}
<div class="acoes"><span class="s" style="font-size:12.5px">ISBN ${esc(l.isbn)}</span>
${ja ? `<a class="btn cinza peq" href="#/livro/${esc(ja.id)}">Na estante</a>` : `<button class="btn peq" data-acao="salvar-isbn">Salvar</button>`}</div>
</div></div>`;
  }
  const camera = isbnTela.camera
    ? `<div class="camera"><video id="camera-video" playsinline muted aria-label="Câmera lendo o código de barras"></video><p>Aponte para o código de barras da contracapa.</p><button type="button" class="btn linha" data-acao="parar-camera">Cancelar câmera</button></div>`
    : cameraDisponivel()
      ? `<button type="button" class="btn linha" data-acao="ligar-camera">${svgCodigo}Ler código de barras</button>`
      : `<p class="rodape">Este navegador não lê código de barras pela câmera. Digite o ISBN aqui embaixo, que funciona do mesmo jeito.</p>`;
  return `<div class="titulo">${voltar("#/buscar")}<h1>Adicionar pelo ISBN</h1></div>
<p class="s" style="margin:0">O ISBN fica na contracapa, junto do código de barras. Com ele a gente acha a sua edição, não outra parecida.</p>
${camera}
${isbnTela.cameraErro ? `<p class="carregando" style="padding:8px 0">${esc(isbnTela.cameraErro)}</p>` : ""}
<form class="busca" data-form="isbn" role="search">
<label for="isbn" style="position:absolute;left:-9999px">ISBN do livro</label>
<input id="isbn" name="isbn" inputmode="numeric" enterkeyhint="search" autocomplete="off" placeholder="Ex.: 978-85-359-0277-8" value="${esc(isbnTela.valor)}">
<button class="btn" style="min-height:48px">Buscar</button>
</form>
${corpo}
<div class="caixa"><b>Não achou a edição?</b><p>Edições antigas ou independentes nem sempre estão nas fontes abertas. Você cadastra à mão e ele fica só na sua estante.</p><a href="#/adicionar" class="link">Adicionar à mão</a></div>
<p class="rodape">Ao salvar, o app busca a ficha da edição pelo ISBN em fontes abertas. A capa, a sinopse e as páginas que vêm do Google não são guardadas.</p>`;
}

async function buscarIsbn(valor) {
  const isbn = isbn13(valor);
  isbnTela = { ...isbnTela, valor: String(valor ?? "").trim(), livro: null, cameraErro: "" };
  if (!isbn) {
    isbnTela = { ...isbnTela, estado: "erro", erro: "Esse ISBN não confere. Confira os números na contracapa e tente de novo." };
    desenhar();
    return;
  }
  isbnTela = { ...isbnTela, estado: "carregando", erro: "" };
  desenhar();
  const [ficha, foto] = await Promise.all([fichaAberta(isbn), capaAberta(isbn)]);
  if (isbnTela.valor !== String(valor ?? "").trim()) return;
  if (ficha && ficha.titulo) {
    isbnTela = { ...isbnTela, estado: "pronto", livro: { isbn, ...ficha, capa: foto, thumb: foto, fonte: "aberta" } };
    desenhar();
    return;
  }
  // Sem ficha aberta, o Google só mostra o que é; nada dele é guardado (mesma regra da busca).
  try {
    const url = "https://www.googleapis.com/books/v1/volumes?" + new URLSearchParams({ q: "isbn:" + isbn, langRestrict: "pt", printType: "books", maxResults: "1", key: GOOGLE_BOOKS_KEY });
    const r = await fetch(url);
    const d = r.ok ? await r.json() : null;
    const v = d && d.items && d.items[0] && d.items[0].volumeInfo;
    if (v && v.title) {
      isbnTela = { ...isbnTela, estado: "pronto", livro: {
        isbn, titulo: [v.title, v.subtitle].filter(Boolean).join(": "), autores: v.authors || [],
        editora: "", ano: "", paginas: null, sinopse: "", capa: foto,
        thumb: ((v.imageLinks || {}).thumbnail || "").replace(/^http:/, "https:"), fonte: "google",
      } };
      desenhar();
      return;
    }
  } catch { /* cai no erro abaixo */ }
  isbnTela = { ...isbnTela, estado: "erro", erro: navigator.onLine ? "Não achamos essa edição nas fontes abertas. Confira o ISBN ou adicione à mão." : "Sem internet agora. A estante funciona, mas buscar a edição precisa de conexão." };
  desenhar();
}

function salvarIsbn(botao) {
  const l = isbnTela.livro;
  if (!l) return;
  const base = {
    id: l.isbn, isbn: l.isbn, status: "quero", pagina: 0, capa: l.capa || null,
    criado: new Date().toISOString(), fonte: l.fonte === "aberta" ? "aberta" : "voce",
  };
  if (l.fonte === "aberta" && l.paginas) {
    salvarLivro({ ...base, titulo: l.titulo, autores: l.autores, editora: l.editora, ano: l.ano, paginas: l.paginas, sinopse: l.sinopse || "" });
    avisarSalvo(base.id);
    desenhar();
    return;
  }
  botao.disabled = true;
  abrirConferir({ ...base, titulo: l.titulo, autores: l.autores, editora: l.editora || "", ano: l.ano || "", paginas: l.paginas || null, sinopse: l.sinopse || "" }, l.fonte !== "aberta");
  botao.disabled = false;
}

function pararCamera() {
  clearInterval(cameraTimer);
  cameraTimer = null;
  if (cameraStream) cameraStream.getTracks().forEach((t) => t.stop());
  cameraStream = null;
  isbnTela = { ...isbnTela, camera: false };
}

async function ligarCamera() {
  isbnTela = { ...isbnTela, camera: true, cameraErro: "" };
  desenhar();
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    const video = document.getElementById("camera-video");
    if (!video) { pararCamera(); return; }
    video.srcObject = cameraStream;
    await video.play();
    const detector = new BarcodeDetector({ formats: ["ean_13"] });
    cameraTimer = setInterval(async () => {
      try {
        const codigos = await detector.detect(video);
        for (const codigo of codigos) {
          const isbn = isbn13(codigo.rawValue);
          if (isbn) { pararCamera(); buscarIsbn(isbn); return; }
        }
      } catch { /* quadro sem código: tenta o próximo */ }
    }, 350);
  } catch (e) {
    pararCamera();
    isbnTela = { ...isbnTela, cameraErro: e && e.name === "NotAllowedError" ? "A câmera não foi liberada. Sem problema: digite o ISBN aqui embaixo." : "Não deu para abrir a câmera agora. Digite o ISBN aqui embaixo." };
    desenhar();
  }
}

// ---------- Livro ----------
let sinopseAberta = false;

function telaLivro(id) {
  const l = livro(id);
  if (!l) return `<div class="titulo">${voltar("#/")}<h1>Livro</h1></div><p class="carregando">Esse livro não está mais na sua estante.</p>`;
  const p = pct(l);
  const progresso = (l.status === "lendo" || l.status === "li") ? `<section class="caixa-cheia">
<div class="linha-dupla"><h2>Seu progresso</h2>${l.paginas ? `<span class="s">${p}%</span>` : ""}</div>
${l.paginas ? `<div class="barra" style="height:8px"><i style="width:${p}%"></i></div>
<div class="s">Página ${l.pagina || 0} de ${l.paginas}${l.status === "li" && l.terminado ? ` · terminou em ${new Date(l.terminado).toLocaleDateString("pt-BR")}` : ""}</div>
${l.status === "lendo" ? `<div class="dois"><button class="btn linha" data-acao="mais10" data-id="${esc(l.id)}">+10 páginas</button><button class="btn" data-acao="pagina" data-id="${esc(l.id)}">Atualizar página</button></div>` : ""}`
    : `<p class="s" style="margin:0">Diga quantas páginas o livro tem para acompanhar o progresso.</p><button class="btn" data-acao="editar" data-id="${esc(l.id)}">Informar páginas</button>`}
</section>` : "";
  const sinopse = l.sinopse ? `<section class="caixa-cheia"><h2>Sinopse</h2><p class="sinopse ${sinopseAberta ? "" : "curta"}">${esc(l.sinopse)}</p><button class="link" style="min-height:36px" data-acao="sinopse">${sinopseAberta ? "ler menos" : "ler mais"}</button></section>` : "";
  const ficha = [["Editora", [l.editora, l.ano].filter(Boolean).join(", ")], ["ISBN", l.isbn], ["Páginas", l.paginas]].filter((x) => x[1]);
  return `<div class="topo">${voltar("#/")}<button class="link" data-acao="editar" data-id="${esc(l.id)}">Editar</button></div>
<div class="livro-topo">${capa(l)}
<div class="secao" style="gap:6px"><h1>${esc(l.titulo)}</h1><div class="s" style="font-size:14px">${esc([autores(l), l.paginas ? l.paginas + " páginas" : ""].filter(Boolean).join(" · "))}</div></div></div>
<div class="abas status" role="group" aria-label="Status de leitura">${PRATELEIRAS.map(([k, nome]) => `<button aria-pressed="${l.status === k}" data-acao="status" data-status="${k}" data-id="${esc(l.id)}">${nome}</button>`).join("")}</div>
${progresso}${sinopse}
${ficha.length ? `<section class="caixa-cheia"><h2>Edição</h2><dl>${ficha.map((x) => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join("")}</dl><div class="miudo">${l.fonte === "aberta" ? "Ficha da edição vinda de fontes abertas pelo ISBN." : "Dados que você preencheu."}</div></section>` : ""}
<button class="link" style="align-self:center;color:var(--sub)" data-acao="tirar" data-id="${esc(l.id)}">Tirar da estante</button>`;
}

function mudarStatus(l, status) {
  if (status === l.status) return;
  l.status = status;
  if (status === "li") { if (l.paginas) l.pagina = l.paginas; l.terminado = new Date().toISOString(); }
  else delete l.terminado;
  if (status === "quero") l.pagina = 0;
  salvarLivro(l);
  if (status !== "quero" && !l.paginas) abrirEditar(l, true);
}

function abrirPagina(l) {
  $folha.innerHTML = `<div class="fundo" data-acao="fechar-folha"><form class="folha" role="dialog" aria-modal="true" aria-label="Atualizar página" data-form="pagina">
<div class="alca"></div><h2>Em que página você está?</h2>
<div class="contador"><button type="button" data-acao="menos1" aria-label="Menos uma página">−</button>
<label><input name="pagina" inputmode="numeric" pattern="[0-9]*" value="${l.pagina || 0}" aria-label="Página atual">de ${l.paginas}</label>
<button type="button" data-acao="mais1" aria-label="Mais uma página">+</button></div>
<div class="dois"><button type="button" class="btn linha" data-acao="terminei">Terminei</button><button class="btn" style="flex:2">Salvar</button></div>
<button type="button" class="link" style="align-self:center;color:var(--sub)" data-acao="fechar-folha">Cancelar</button>
</form></div>`;
  pendente = l;
}

function abrirEditar(l, soPaginas) {
  pendente = l;
  $folha.innerHTML = `<div class="fundo" data-acao="fechar-folha"><form class="folha" role="dialog" aria-modal="true" aria-label="Editar livro" data-form="editar">
<div class="alca"></div><h2>${soPaginas ? "Quantas páginas tem?" : "Editar livro"}</h2>
${soPaginas ? `<p class="s" style="margin:0">Com o total de páginas dá para ver o seu progresso.</p>` : `<label class="campo">Título<input name="titulo" required value="${esc(l.titulo)}"></label>
<label class="campo">Autor<input name="autor" value="${esc(autores(l))}"></label>`}
<label class="campo">Total de páginas<input name="paginas" inputmode="numeric" pattern="[0-9]*" placeholder="Ex.: 320" value="${l.paginas || ""}"></label>
<div class="dois"><button type="button" class="btn linha" data-acao="fechar-folha">${soPaginas ? "Depois" : "Cancelar"}</button><button class="btn">Salvar</button></div>
</form></div>`;
  $folha.querySelector("input")?.focus();
}

// ---------- Adicionar à mão ----------
function telaAdicionar() {
  return `<div class="titulo">${voltar("#/buscar")}<h1>Adicionar livro</h1></div>
<form class="form" data-form="adicionar">
<label class="campo">Título (obrigatório)<input name="titulo" required autocomplete="off"></label>
<label class="campo">Autor (obrigatório)<input name="autor" required autocomplete="off"></label>
<div class="grade2"><label class="campo">Páginas<input name="paginas" inputmode="numeric" pattern="[0-9]*"></label>
<label class="campo">ISBN, se tiver<input name="isbn" inputmode="numeric"></label></div>
<label class="campo">Editora<input name="editora" autocomplete="off"></label>
<div class="caixa-cheia" style="font-size:12.5px;line-height:1.5;color:var(--sub)">Este livro fica só na sua estante. Ninguém mais vê, e ele ganha uma capa de texto na cor do app.</div>
<button class="btn">Salvar na minha estante</button>
</form>`;
}

// ---------- conta ----------
let confirmandoApagar = false;

function abrirEntrar() {
  $folha.innerHTML = `<div class="fundo" data-acao="fechar-folha"><div class="folha" role="dialog" aria-modal="true" aria-label="Entrar na sua conta">
<div class="alca"></div>
<h2>Guarde sua estante na sua conta</h2>
<p class="s" style="font-size:14.5px;line-height:1.5;margin:0">Entre com o Google para abrir seus livros em qualquer aparelho. Os livros que já estão neste celular vão junto.</p>
<button class="btn google" data-acao="entrar-google">${svgGoogle}Entrar com Google</button>
<button class="btn" style="background:transparent;color:var(--lilas)" data-acao="fechar-folha">Agora não</button>
<p class="miudo" style="text-align:center">A conta guarda seu nome, seu e-mail e seus livros. Nada é vendido nem compartilhado, e você pode apagar tudo quando quiser.</p>
</div></div>`;
}

function telaConta() {
  const u = usuarioAtual();
  if (!u) {
    return `<div class="titulo">${voltar("#/")}<h1>Sua conta</h1></div>
<section class="caixa-cheia"><h2>Você ainda não entrou</h2><p class="s" style="margin:0">Entre com o Google para abrir seus livros em qualquer aparelho.</p>
<button class="btn google" data-acao="entrar-google">${svgGoogle}Entrar com Google</button></section>`;
  }
  const n = ler().length;
  const apagar = confirmandoApagar
    ? `<div class="perigo"><b>Apagar sua conta?</b><p>Sua conta e ${n === 1 ? "o livro" : `os ${n} livros`} da estante saem do Marcapágina para sempre. Não dá para desfazer.</p>
<div class="dois"><button class="btn cinza" data-acao="cancelar-apagar">Cancelar</button><button class="btn vermelho" data-acao="apagar-conta">Apagar tudo</button></div></div>`
    : `<button class="btn perigo-linha" data-acao="pedir-apagar">Apagar conta e livros</button>`;
  return `<div class="titulo">${voltar("#/")}<h1>Sua conta</h1></div>
<section class="caixa-cheia linha-conta"><div class="avatar grande">${esc(inicial(u))}</div><div style="min-width:0"><div class="t">${esc(nomeDe(u))}</div><div class="s" style="overflow-wrap:anywhere">entrou com Google · ${esc(u.email || "")}</div></div></section>
<section class="caixa-cheia"><div class="t">Estante salva na conta</div><p class="s" style="margin:0">${n === 1 ? "1 livro" : `${n} livros`} · Abra o Marcapágina em outro aparelho, entre com o mesmo Google e seus livros aparecem lá.</p></section>
<button class="btn cinza" data-acao="sair-conta">Sair da conta</button>
<p class="miudo" style="margin-top:-8px">Ao sair, os livros continuam na sua conta e somem deste aparelho até você entrar de novo.</p>
<div class="separador"></div>
${apagar}`;
}

// ---------- sincronia com a conta ----------
// Uma sincronia por vez, em fila. O que a pessoa muda enquanto ela roda é guardado e vai na próxima.
let timerSinc = null;
let fila = Promise.resolve();
let sincronizando = 0;
function agendarSincronia() {
  clearTimeout(timerSinc);
  timerSinc = setTimeout(() => sincronizar().catch(() => {}), 800);
}
function sincronizar() {
  if (!usuarioAtual()) return Promise.resolve({ novosDoAparelho: 0 });
  sincronizando++;
  const vez = fila.catch(() => {}).then(sincronizarUmaVez);
  fila = vez;
  return vez.finally(() => { sincronizando--; });
}
async function sincronizarUmaVez() {
  if (!usuarioAtual()) return { novosDoAparelho: 0 };
  const base = ler();
  const removidos = pendentesDeRemocao();
  const daConta = await livrosDaConta();
  const r = juntar(base, daConta, lerIds(CHAVE_SINC), removidos);
  await enviarLivros(r.enviar);
  await tirarDaConta(r.tirar);
  // Tira da lista de pendentes só o que foi tratado agora; o que foi tirado durante a sincronia fica para a próxima.
  removidos.forEach((id) => removidosNaMemoria.delete(id));
  gravarIds(CHAVE_REMOVIDOS, lerIds(CHAVE_REMOVIDOS).filter((id) => !removidos.includes(id)));
  // Mudanças feitas durante a sincronia valem mais que o resultado dela.
  const agora = ler();
  const antes = new Map(base.map((l) => [l.id, JSON.stringify(l)]));
  const mudouAqui = agora.filter((l) => antes.get(l.id) !== JSON.stringify(l));
  const tiradoAqui = new Set(base.filter((l) => !agora.some((x) => x.id === l.id)).map((l) => l.id));
  const final = new Map(r.lista.filter((l) => !tiradoAqui.has(l.id)).map((l) => [l.id, l]));
  for (const l of mudouAqui) final.set(l.id, l);
  const lista = [...final.values()].sort((a, b) => (b.atualizado || "").localeCompare(a.atualizado || ""));
  gravarIds(CHAVE_SINC, r.lista.map((l) => l.id).filter((id) => !tiradoAqui.has(id)));
  gravarLocal(lista);
  if (mudouAqui.length || tiradoAqui.size) agendarSincronia();
  if (JSON.stringify(lista) !== JSON.stringify(agora) && !$folha.innerHTML) desenhar();
  return r;
}
function limparAparelho() {
  gravarLocal([]);
  gravarIds(CHAVE_SINC, []);
  gravarIds(CHAVE_REMOVIDOS, []);
  removidosNaMemoria.clear();
}

async function comecarConta() {
  const { usuario, erro } = await iniciarConta();
  if (erro) { try { sessionStorage.removeItem("marcapagina.entrando"); } catch {} avisar("<span>Não deu para entrar com o Google agora. Tente de novo daqui a pouco.</span>"); return; }
  if (!usuario) { desenhar(); return; }
  let voltou = false;
  try { voltou = sessionStorage.getItem("marcapagina.entrando") === "1"; sessionStorage.removeItem("marcapagina.entrando"); } catch {}
  desenhar();
  try {
    const r = await sincronizar();
    if (voltou) {
      const n = r.novosDoAparelho;
      avisar(`<span>Pronto, você entrou.${n === 1 ? " O livro deste celular foi para a sua conta." : n > 1 ? ` Os ${n} livros deste celular foram para a sua conta.` : ""}</span>`);
    }
  } catch {
    if (voltou) avisar("<span>Você entrou, mas a estante ainda não foi para a conta. Ela vai quando a internet voltar.</span>");
  }
  desenhar();
}

// ---------- rotas e eventos ----------
function rota() {
  const h = location.hash.replace(/^#\/?/, "");
  const [nome, ...resto] = h.split("/");
  return { nome: nome || "inicio", id: decodeURIComponent(resto.join("/")) };
}

function desenhar() {
  const r = rota();
  const telas = { inicio: telaInicio, buscar: telaBuscar, isbn: telaIsbn, livro: () => telaLivro(r.id), adicionar: telaAdicionar, conta: telaConta };
  $app.innerHTML = (telas[r.nome] || telaInicio)();
  document.querySelectorAll(".nav a").forEach((a) => { if (a.dataset.nav === r.nome) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
}

function fecharFolha() { $folha.innerHTML = ""; pendente = null; }

let ultimaRota = "";
window.addEventListener("hashchange", () => {
  pararCamera();
  fecharFolha();
  const r = rota();
  if (r.nome !== ultimaRota) { sinopseAberta = false; confirmandoApagar = false; window.scrollTo(0, 0); }
  ultimaRota = r.nome;
  desenhar();
  if (r.nome === "buscar" && busca.estado === "inicio") document.getElementById("q")?.focus();
});

document.addEventListener("click", (e) => {
  const alvo = e.target.closest("[data-acao]");
  if (!alvo) return;
  const acao = alvo.dataset.acao;
  if (acao === "fechar-folha") { if (alvo.classList.contains("fundo") && e.target !== alvo) return; e.preventDefault(); fecharFolha(); return; }
  const l = alvo.dataset.id ? livro(alvo.dataset.id) : null;
  if (acao === "fechar-nota") { try { localStorage.setItem(CHAVE_NOTA, "1"); } catch {} desenhar(); }
  else if (acao === "abrir-entrar") abrirEntrar();
  else if (acao === "entrar-google") {
    alvo.disabled = true; alvo.lastChild.textContent = "Abrindo o Google…";
    try { sessionStorage.setItem("marcapagina.entrando", "1"); } catch {}
    entrarComGoogle().catch(() => { alvo.disabled = false; alvo.lastChild.textContent = "Entrar com Google"; avisar("<span>Não deu para abrir o Google agora. Confira a internet e tente de novo.</span>"); });
  }
  else if (acao === "sair-conta") {
    alvo.disabled = true;
    sincronizar().then(() => sairDaConta()).then(() => { limparAparelho(); location.hash = "#/"; desenhar(); avisar("<span>Você saiu. Seus livros continuam na sua conta.</span>"); })
      .catch(() => { alvo.disabled = false; avisar("<span>Sem internet agora, e alguns livros ainda não foram para a conta. Tente sair de novo com internet.</span>"); });
  }
  else if (acao === "pedir-apagar") { confirmandoApagar = true; desenhar(); }
  else if (acao === "cancelar-apagar") { confirmandoApagar = false; desenhar(); }
  else if (acao === "apagar-conta") {
    alvo.disabled = true;
    apagarConta().then(() => { confirmandoApagar = false; limparAparelho(); location.hash = "#/"; desenhar(); avisar("<span>Sua conta e seus livros foram apagados.</span>"); })
      .catch(() => { alvo.disabled = false; avisar("<span>Não deu para apagar agora. Confira a internet e tente de novo.</span>"); });
  }
  else if (acao === "aba") { abaInicio = alvo.dataset.aba; desenhar(); }
  else if (acao === "salvar") salvarDoGoogle(Number(alvo.dataset.i), alvo);
  else if (acao === "salvar-isbn") salvarIsbn(alvo);
  else if (acao === "ligar-camera") ligarCamera();
  else if (acao === "parar-camera") { pararCamera(); desenhar(); }
  else if (acao === "mais10" && l && l.paginas) {
    l.pagina = Math.min(l.paginas, (l.pagina || 0) + 10);
    if (l.pagina >= l.paginas) { mudarStatus(l, "li"); avisar("<span>Livro terminado! Foi para Li.</span>"); } else salvarLivro(l);
    desenhar();
  }
  else if (acao === "status" && l) { mudarStatus(l, alvo.dataset.status); desenhar(); }
  else if (acao === "pagina" && l) abrirPagina(l);
  else if (acao === "editar" && l) abrirEditar(l, false);
  else if (acao === "sinopse") { sinopseAberta = !sinopseAberta; desenhar(); }
  else if (acao === "tirar" && l) {
    if (alvo.dataset.confirmar) { tirarLivro(l.id); location.hash = "#/"; avisar(`<span>${esc(l.titulo)} saiu da estante.</span>`); }
    else { alvo.dataset.confirmar = "1"; alvo.textContent = "Toque de novo para tirar"; alvo.style.color = "#fca5a5"; }
  }
  else if (acao === "menos1" || acao === "mais1") {
    const inp = $folha.querySelector("input[name=pagina]");
    const max = pendente?.paginas || 99999;
    inp.value = Math.max(0, Math.min(max, (inteiro(inp.value) || 0) + (acao === "mais1" ? 1 : -1)));
  }
  else if (acao === "terminei" && pendente) { const x = pendente; fecharFolha(); mudarStatus(x, "li"); avisar("<span>Livro terminado! Foi para Li.</span>"); desenhar(); }
});

document.addEventListener("submit", (e) => {
  const f = e.target.closest("form[data-form]");
  if (!f) return;
  e.preventDefault();
  const dados = Object.fromEntries(new FormData(f));
  const tipo = f.dataset.form;
  if (tipo === "busca") { buscar(dados.q || ""); return; }
  if (tipo === "isbn") { pararCamera(); buscarIsbn(dados.isbn || ""); return; }
  if (tipo === "adicionar") {
    const titulo = (dados.titulo || "").trim();
    if (!titulo) return;
    const isbn = soDigitos(dados.isbn);
    const ja = naEstante(isbn);
    if (ja) { location.hash = "#/livro/" + encodeURIComponent(ja.id); return; }
    const l = { id: novoId(), isbn, titulo, autores: (dados.autor || "").split(",").map((s) => s.trim()).filter(Boolean), editora: (dados.editora || "").trim(), paginas: inteiro(dados.paginas), pagina: 0, status: "quero", capa: null, criado: new Date().toISOString(), fonte: "voce" };
    salvarLivro(l);
    f.reset();
    location.hash = "#/livro/" + encodeURIComponent(l.id);
    avisar("<span>Salvo em Quero ler.</span>");
    return;
  }
  if (!pendente) return;
  const l = pendente;
  if (tipo === "conferir") {
    if (dados.titulo !== undefined) {
      l.titulo = (dados.titulo || "").trim() || l.titulo;
      l.autores = (dados.autor || "").split(",").map((s) => s.trim()).filter(Boolean);
    }
    l.paginas = inteiro(dados.paginas);
    salvarLivro(l);
    fecharFolha();
    avisarSalvo(l.id);
    desenhar();
  } else if (tipo === "editar") {
    if (dados.titulo !== undefined) {
      l.titulo = (dados.titulo || "").trim() || l.titulo;
      l.autores = (dados.autor || "").split(",").map((s) => s.trim()).filter(Boolean);
    }
    l.paginas = inteiro(dados.paginas);
    if (l.paginas && (l.pagina || 0) > l.paginas) l.pagina = l.paginas;
    if (l.status === "li" && l.paginas) l.pagina = l.paginas;
    salvarLivro(l);
    fecharFolha();
    desenhar();
  } else if (tipo === "pagina") {
    const n = Math.max(0, Math.min(l.paginas || 99999, inteiro(dados.pagina) || 0));
    l.pagina = n;
    fecharFolha();
    if (l.paginas && n >= l.paginas) { mudarStatus(l, "li"); avisar("<span>Livro terminado! Foi para Li.</span>"); }
    else salvarLivro(l);
    desenhar();
  }
});

document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $folha.innerHTML) fecharFolha(); });

ultimaRota = rota().nome;
desenhar();
comecarConta();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && usuarioAtual()) sincronizar().catch(() => {}); });
window.addEventListener("online", () => { if (usuarioAtual()) sincronizar().catch(() => {}); });
// ---------- versão nova ----------
// Lição do Pós-Crédito: aparelho preso em versão antiga. Quando a pessoa volta ao app,
// ele procura versão nova; se ela já chegou, recarrega numa hora em que nada se perde.
let versaoNova = false;
function podeRecarregar() {
  return !$folha.innerHTML && rota().nome !== "adicionar" && !sincronizando && !cameraStream;
}
function recarregarSePuder() {
  if (versaoNova && podeRecarregar()) { versaoNova = false; location.reload(); }
}
if ("serviceWorker" in navigator && location.protocol === "https:") {
  const jaTinhaVersao = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").then((reg) => {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") reg.update().catch(() => {});
    });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!jaTinhaVersao) return; // primeira visita: nada para trocar
    versaoNova = true;
    if (document.visibilityState === "hidden") recarregarSePuder();
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") recarregarSePuder(); });
  window.addEventListener("hashchange", recarregarSePuder);
}
