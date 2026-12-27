// Testes da junção entre a estante do aparelho e a da conta. Rodar com: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

// conta.js importa config.js, que só tem constantes; dá para importar direto no Node.
const { juntar } = await import("../app/conta.js");
const L = (id, t) => ({ id, titulo: id, atualizado: t });

test("primeiro login envia os livros do aparelho", () => {
  const r = juntar([L("a", "2"), L("b", "2")], [], [], []);
  assert.deepEqual(r.enviar.map((x) => x.id), ["a", "b"]);
  assert.equal(r.novosDoAparelho, 2);
});

test("a mudança mais nova vence", () => {
  const r = juntar([L("a", "3"), L("b", "1")], [L("a", "2"), L("b", "2"), L("c", "1")], ["a", "b"], []);
  assert.deepEqual(r.enviar.map((x) => x.id), ["a"]);
  assert.deepEqual(r.lista.map((x) => x.id + x.atualizado), ["a3", "b2", "c1"]);
});

test("livro tirado em outro aparelho sai deste", () => {
  const r = juntar([L("a", "1"), L("x", "1")], [L("b", "1")], ["a", "x"], []);
  assert.deepEqual(r.lista.map((x) => x.id), ["b"]);
});

test("livro tirado aqui sai da conta", () => {
  const r = juntar([L("a", "1")], [L("a", "1"), L("b", "1")], ["a", "b"], ["b"]);
  assert.deepEqual(r.tirar, ["b"]);
  assert.deepEqual(r.lista.map((x) => x.id), ["a"]);
});

test("livro tirado e adicionado de novo fica na conta", () => {
  const r = juntar([L("b", "5")], [L("b", "1")], ["b"], ["b"]);
  assert.deepEqual(r.tirar, []);
  assert.deepEqual(r.enviar.map((x) => x.id), ["b"]);
});

test("sem conta, enviar ou tirar falha em vez de fingir que deu certo", async () => {
  const { enviarLivros, tirarDaConta } = await import("../app/conta.js");
  await assert.rejects(enviarLivros([L("a", "1")]), /sem-conta/);
  await assert.rejects(tirarDaConta(["a"]), /sem-conta/);
  await enviarLivros([]); // nada a fazer não é erro
});
