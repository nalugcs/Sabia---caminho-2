import { test, expect, mock } from "bun:test";
import { frasesDaAula } from "../src/lib/ai/frases";
import { normalizar } from "../src/lib/avaliacao";
import { QUESTOES_POR_MODO, IDIOMAS } from "../src/lib/pesquisa";

mock.module("@/lib/db", () => ({
  db: { incidentLog: { create: async () => ({}) } },
}));
const { fallbackLocalExercicios } = await import("../src/lib/ai/exercicios");

for (const idioma of IDIOMAS) {
  for (let aula = 1; aula <= 10; aula++) {
    test(
      idioma +
        " · lição " +
        aula +
        " · seleção, escrita, ordenação e pares resolvíveis",
      () => {
        const frases = frasesDaAula(aula, idioma);
        expect(frases.length).toBeGreaterThanOrEqual(6);
        for (const f of frases) {
          expect(f.lacuna.replace("____", f.palavra)).toBe(f.frase);
          expect(f.frase).not.toMatch(/[\[\]]/);
        }
        for (const modo of ["completar", "jogo"]) {
          const qtd = QUESTOES_POR_MODO[modo];
          const lote = fallbackLocalExercicios(
            {
              idioma,
              aula,
              nivel: "Básico",
              tema: "Teste",
              objetivo: "Teste",
              conteudo: [],
              modo,
            },
            qtd,
            modo,
          );
          expect(lote.length).toBe(qtd);
          expect(new Set(lote.map((x) => x.tipo)).size).toBe(
            modo === "jogo" ? 4 : 3,
          );
          for (const x of lote) {
            if (x.tipo === "multipla") {
              expect(x.alternativas).toContain(x.gabarito);
              expect(new Set(x.alternativas?.map(normalizar)).size).toBe(3);
            }
            if (x.tipo === "ordenar") {
              expect(x.palavras?.slice().sort()).toEqual(
                x.gabarito.split(" ").sort(),
              );
              expect(x.palavras?.join(" ")).not.toBe(x.gabarito);
            }
            if (x.tipo === "associar") {
              for (const i of [0, 1])
                expect(new Set(x.pares?.map((p) => p[i])).size).toBe(3);
            }
            if (x.tipo === "digitada" && modo === "completar")
              expect(x.enunciado).toContain("____");
          }
        }
      },
    );
  }
}
