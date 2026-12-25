// ISBN: limpar, conferir o dígito verificador e guardar sempre como ISBN-13,
// que é a chave da edição na base de livros (docs/decisoes/2026-12-24-base-de-livros.md).

export function limparIsbn(valor) {
  return String(valor ?? "").replace(/[^0-9Xx]/g, "").toUpperCase();
}

function isbn10Valido(isbn) {
  if (!/^\d{9}[\dX]$/.test(isbn)) return false;
  let soma = 0;
  for (let i = 0; i < 10; i++) {
    const d = isbn[i] === "X" ? 10 : Number(isbn[i]);
    soma += d * (10 - i);
  }
  return soma % 11 === 0;
}

function isbn13Valido(isbn) {
  if (!/^97[89]\d{10}$/.test(isbn)) return false;
  let soma = 0;
  for (let i = 0; i < 13; i++) soma += Number(isbn[i]) * (i % 2 ? 3 : 1);
  return soma % 10 === 0;
}

export function isbnValido(valor) {
  const isbn = limparIsbn(valor);
  return isbn.length === 10 ? isbn10Valido(isbn) : isbn13Valido(isbn);
}

// Devolve o ISBN-13 (convertendo o ISBN-10) ou "" se não for um ISBN válido.
// Código de barras de produto que não é livro (não começa com 978/979) também volta "".
export function isbn13(valor) {
  const isbn = limparIsbn(valor);
  if (isbn.length === 13) return isbn13Valido(isbn) ? isbn : "";
  if (!isbn10Valido(isbn)) return "";
  const base = "978" + isbn.slice(0, 9);
  let soma = 0;
  for (let i = 0; i < 12; i++) soma += Number(base[i]) * (i % 2 ? 3 : 1);
  return base + String((10 - (soma % 10)) % 10);
}
