import { test, expect } from "bun:test";
import { series, ordem } from "../demo/desafios";
import { cenas, idiomas } from "../src/components/sabia/cenas";
import { retornos } from "../src/components/sabia/retorno";
import { replicas } from "../src/components/sabia/replicas";
test("os desafios usam falas distintas dos ensaios, revisões e réplicas", () => {
  const conhecidas = new Set([
    ...cenas.flatMap((c) => c.falas.flat()),
    ...retornos.flat().flatMap((c) => c.falas.flat()),
    ...replicas.flat().flatMap((c) => c.falas.flat()),
  ]);
  const novas = new Set<string>();
  for (const c of series.flat()) {
    expect(c.falas).toHaveLength(idiomas.length);
    for (const [fala, exemplo] of c.falas) {
      expect(conhecidas.has(fala)).toBe(false);
      expect(exemplo.trim().length).toBeGreaterThan(6);
      novas.add(fala);
    }
  }
  expect(novas.size).toBe(27);
});
test("cada série alterna a primeira intenção e inclui todas as três", () => {
  expect(series.map((_, s) => ordem(s)[0])).toEqual([0, 1, 2]);
  series.forEach((_, s) => expect(ordem(s).sort()).toEqual([0, 1, 2]));
});
