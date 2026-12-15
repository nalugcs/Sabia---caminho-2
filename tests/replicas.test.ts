import { test, expect } from "bun:test";
import { replicas, conferir } from "../src/components/sabia/replicas";
import { cenas, idiomas } from "../src/components/sabia/cenas";
import { retornos } from "../src/components/sabia/retorno";
test("cada contexto oferece uma continuação, uma pista parcial e uma pergunta de autoavaliação", () => {
  expect(replicas).toHaveLength(cenas.length);
  const falas = new Set<string>();
  for (const [i, grupo] of replicas.entries()) {
    expect(grupo).toHaveLength(retornos[i].length + 1);
    grupo.forEach((r, j) => {
      expect(conferir[i][j]).toEndWith("?");
      expect(r.conferir).toEndWith("?");
      expect(r.falas).toHaveLength(idiomas.length);
      for (const [pergunta, inicio, exemplo] of r.falas) {
        expect(inicio).toEndWith("…");
        expect(exemplo.startsWith(inicio.slice(0, -1))).toBe(true);
        expect(exemplo.length).toBeGreaterThan(inicio.length);
        falas.add(pergunta);
      }
    });
  }
  expect(falas.size).toBe(27);
});
