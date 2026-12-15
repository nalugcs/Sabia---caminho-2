import { expect, test } from "bun:test";
import { praticaGuiada } from "../src/lib/ai/guiado";
import { idPesquisa, celulaCSV } from "../src/lib/identificador";
import {
  promptAberturaConversa,
  promptMensagemConversa,
  promptFeedbackFinal,
} from "../src/lib/ai/prompts";
import { extrairNotaOculta } from "../src/lib/ai/parse";

const contexto = {
  idioma: "Francês",
  aula: 9,
  nivel: "Básico",
  nivelCEFR: "A1",
  tema: "Voyages",
  objetivo: "Pedir ajuda",
  conteudo: ["gare"],
  modo: "conversa",
};
test("A abertura guiada respeita a aula e oferece apoio em português no A1", () => {
  const inicio = praticaGuiada(promptAberturaConversa(contexto));
  expect(inicio).toContain("gare");
  expect(inicio).toContain("estação");
  expect(extrairNotaOculta(inicio).nota).toBeNull();
});
test("Prática local avança entre exemplos sem inventar uma nota", () => {
  const primeiro = praticaGuiada(promptMensagemConversa(contexto, "gare", []));
  const segundo = praticaGuiada(
    promptMensagemConversa(contexto, "gare".repeat(50), [
      { role: "PROFESSORA", content: primeiro },
    ]),
  );
  expect(segundo).not.toBe(primeiro);
  for (const texto of [primeiro, segundo])
    expect(extrairNotaOculta(texto).nota).toBeNull();
});
test("Resumo preserva a avaliação ausente e não confunde duração com percentual", () => {
  const texto = praticaGuiada(
    promptFeedbackFinal(contexto, [], {
      descricao: "- Nota média das interações: sem avaliação\n- Tempo: 70 min",
    }),
  );
  expect(texto).toContain("sem avaliação");
  expect(texto).not.toContain("Principais acertos");
  const revisao = praticaGuiada(
    promptFeedbackFinal(contexto, [], {
      descricao: "- Acertos: 1 (10%)\n- Tempo: 70 min",
    }),
  );
  expect(revisao).toContain("Reveja");
});
test("Identificadores de pesquisa são estáveis e nunca têm o formato de acesso", () => {
  expect(idPesquisa("p1")).toBe(idPesquisa("p1"));
  expect(idPesquisa("p2")).not.toBe(idPesquisa("p1"));
  expect(idPesquisa("p1")).not.toStartWith("SAB-");
  expect(celulaCSV('Texto "livre"')).toBe('"Texto ""livre"""');
  expect(celulaCSV("=1+2")).toBe('"\'=1+2"');
});
