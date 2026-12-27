// O ISBN digitado ou lido da câmera precisa ser conferido antes de buscar a edição:
// dígito verificador errado é erro de digitação, e código de barras de outro produto não é livro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { limparIsbn, isbnValido, isbn13 } from "../app/isbn.js";

test("limpa hífens, espaços e o prefixo ISBN", () => {
  assert.equal(limparIsbn("ISBN 978-85-359-0277-8"), "9788535902778");
  assert.equal(limparIsbn("85-359-0277-5"), "8535902775");
});

test("aceita ISBN-13 brasileiro e ISBN-10 válido", () => {
  assert.equal(isbnValido("9788535902778"), true);
  assert.equal(isbnValido("8535902775"), true);
  assert.equal(isbnValido("0-8044-2957-X"), true);
});

test("recusa dígito verificador errado", () => {
  assert.equal(isbnValido("9788535902779"), false);
  assert.equal(isbnValido("8535902776"), false);
});

test("recusa código de barras que não é de livro e texto qualquer", () => {
  assert.equal(isbnValido("7891000100103"), false);
  assert.equal(isbnValido(""), false);
  assert.equal(isbnValido("123"), false);
});

test("guarda sempre como ISBN-13, convertendo o ISBN-10", () => {
  assert.equal(isbn13("978-85-359-0277-8"), "9788535902778");
  assert.equal(isbn13("8535902775"), "9788535902778");
  assert.equal(isbn13("9788535902779"), "");
});
