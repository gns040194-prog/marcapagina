// A página de privacidade precisa abrir sem login e cobrir o que o Google e a LGPD pedem.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../app/privacidade.html", import.meta.url), "utf8");
const texto = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("é uma página estática em pt-BR, sem script e sem login", () => {
  assert.match(html, /<html lang="pt-BR">/);
  assert.doesNotMatch(html, /<script/i);
  assert.match(html, /<link rel="canonical" href="https:\/\/marcapagina\.sublu\.com\.br\/privacidade">/);
});

test("cobre o que o app guarda, para quê, e como apagar", () => {
  for (const trecho of [
    "O que o app guarda", "e-mail", "nome", "estante",
    "Para que usamos", "Não vendemos nem compartilhamos",
    "sem o seu nome", "Apagar conta e livros", "LGPD",
  ]) assert.ok(texto.includes(trecho), `falta: ${trecho}`);
});

test("tem o contato certo", () => {
  assert.match(html, /mailto:marcapagina@sublu\.com\.br/);
});

test("não fala da meta de tamanho da base", () => {
  assert.doesNotMatch(texto, /maior base/i);
});
