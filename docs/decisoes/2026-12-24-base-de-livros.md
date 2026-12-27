# Decisão: base própria de edições brasileiras

- **Data:** 24/12/2026
- **Quem decidiu:** Guilherme (dono do Marcapágina)
- **Estado:** aprovada como direção. Nada foi construído ainda.
- **Origem:** estudo "Base própria de livros do Brasil para o Marcapágina" (24/12/2026), com 6 perguntas de sim ou não. As 6 foram respondidas com sim.

## Objetivo

Ter uma base de livros nossa como primeiro ativo da Sublu. Um agente preenche a base dia a dia, como um funcionário, e a comunidade enriquece a base ao cuidar dos próprios livros. Com o tempo (meses ou anos), a base passa a ter só os dados de que o app precisa, sem depender de terceiros para o básico.

O objetivo de escala da base está registrado em documento interno do Guilherme e é o objetivo principal do projeto de dados. Cada fase, cada decisão de modelo de dados e cada tela é desenhada para chegar a ele: crescer com o uso, um agente enriquecendo a base dia a dia, a comunidade corrigindo e a origem guardada por campo.

**Regra para conflitos:** se uma decisão técnica conflitar com esse objetivo, o conflito vai para o Guilherme. O objetivo não é reduzido para caber na decisão.

## As 6 decisões

1. **Direção aprovada.** Uma base enxuta de edições brasileiras, que cresce com o uso e guarda só fatos da edição.
2. **Capa e sinopse ficam fora da base compartilhada por enquanto.** Na tela do leitor, elas continuam vindo da fonte na hora. Podem entrar na base no futuro, com permissão de editoras ou da CBL, quando houver leitores para mostrar.
3. **A base mora no projeto Supabase do Marcapágina**, com teto de 150 MB, para nunca disputar espaço com as estantes e o login.
4. **Depois da Etapa 2**, contamos as edições brasileiras (ISBN 978-85 e 978-65) no arquivo mensal da Open Library antes de semear qualquer coisa.
5. **Ao conferir a ficha, o app avisa que ela entra sem nome na base de todos.** É obrigatório, para manter a promessa de que os dados de quem lê não são compartilhados.
6. **A meta de escala de longo prazo é o objetivo principal do projeto de dados desde já**, registrada em documento interno do Guilherme. O que espera ter leitores é só a comunicação: nenhuma promessa pública sobre o tamanho da base antes disso.

## Regras que valem desde já

- **Nada que vem do Google Livros entra em base nenhuma.** Os termos das APIs do Google (seção 5e) proíbem montar banco ou guardar cópia permanente do que a API devolve. A busca do Google continua só como busca, com "powered by Google" e link para o Google Livros.
- **Só fatos da edição na base compartilhada:** ISBN-13 (chave), título e subtítulo, autores, editora, ano, páginas, idioma, obra (quando a Open Library já agrupa) e a origem de cada campo.
- **Nenhum dado de quem leu.** A base sabe que o livro existe, nunca quem o tem. "Conferido por" é só uma contagem.
- **Fontes que podem semear:** só a Open Library (catálogo em domínio público e CC0), pelo arquivo mensal, nunca pela API em massa. Capas da Open Library só pelo endereço deles, sem baixar em massa.
- **Fontes só para consulta na hora:** BrasilAPI (volume de uma pessoa real, sem varredura) e Google Livros.

## Fases, sem mudar a ordem do plano aprovado

| Quando | O que entra |
|---|---|
| Etapas 1 e 2 (agora) | Nada novo. Só manter a regra de não guardar o que vem do Google. |
| Depois da Etapa 2 | Contar as edições brasileiras no arquivo mensal da Open Library e decidir se vale semear. |
| Etapa 3 (código de barras e edição brasileira) | A base nasce: ficha mínima, busca na base primeiro, ficha conferida pelo leitor entra sem nome, teto de 150 MB. |
| Etapa 4 (sagas) | As sagas apontam para fichas da base. |
| Depois do lançamento | Correções por leitores, agrupar obras, conversa com CBL ou editoras sobre capa e sinopse. |

Cada passo vem para aprovação do Guilherme antes de ser ligado para leitores. Nenhuma tabela é criada no Supabase antes da Etapa 3.

## Pontos para resolver na Etapa 3

- Hoje, quando a BrasilAPI não acha a ficha, a folha "Confira os dados" vem preenchida com título e autor do Google, e o livro salvo fica com origem "voce". Na estante pessoal isso é aceitável. Antes de a base existir, a origem precisa separar "digitado pelo leitor" de "pré-preenchido pela busca", e uma ficha só entra na base com campos de fonte permitida ou confirmados pelo leitor.
- Não confirmado: o que o Supabase grátis faz quando o projeto passa de 500 MB. Conferir antes de ligar a base.
