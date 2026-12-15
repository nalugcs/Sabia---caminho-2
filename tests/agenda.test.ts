import { test, expect } from "bun:test";
import { combinar, exportar, importar } from "../demo/agenda";
import { marcar, type Agenda } from "../src/components/sabia/retorno";
test("preserva as nove revisões sem copiar outras chaves", () => {
  let a: Agenda = {};
  for (let i = 0; i < 9; i++)
    a = marcar(
      a,
      Math.floor(i / 3) + "-" + (i % 3),
      1700000000000 + i,
      true,
      i % 3,
      i % 2,
    );
  const s = exportar({ ...a, desconhecida: 15 });
  expect(s).not.toContain("desconhecida");
  expect(importar(s)).toEqual(a);
});
test("reimportar mantém data, etapa e variação locais, inclusive em agenda antiga", () => {
  const a = { "0-0": 100 };
  const b = marcar(marcar({}, "0-0", 500, true, 2, 0), "2-2", 300, false, 1, 1);
  const c = combinar(a, b);
  expect(c.novas).toHaveLength(1);
  expect(c.agenda).toEqual({ ...a, "2-2": 600300, "nivel2-2": 0, "vez2-2": 0 });
  expect(combinar(c.agenda, b).novas).toHaveLength(0);
});
test("rejeita cópia truncada, vazia, duplicada ou fora do formato", () => {
  const dado = JSON.parse(exportar({ "2-1": 10000 }));
  for (const raw of [
    "x".repeat(8193),
    "{",
    "null",
    "[]",
    exportar({}),
    JSON.stringify({ ...dado, formato: "v2" }),
    JSON.stringify({ ...dado, itens: dado.itens.concat(dado.itens) }),
  ])
    expect(() => importar(raw)).toThrow();
  for (const campo of [
    { idioma: "ru" },
    { cena: "qualquer" },
    { quando: 0 },
    { quando: 1e20 },
    { etapa: 3 },
    { variacao: 2 },
    { quando: "100" },
  ])
    expect(() =>
      importar(
        JSON.stringify({ ...dado, itens: [{ ...dado.itens[0], ...campo }] }),
      ),
    ).toThrow();
});
