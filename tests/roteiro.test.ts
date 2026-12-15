import { test, expect } from "bun:test";
import { roteiro } from "../demo/roteiro";
test("Pia prioriza a revisão mais antiga e respeita a troca de idioma", () => {
  const agenda = { "2-2": 3, "1-1": 2, "2-0": 4 };
  expect(roteiro(agenda, 10, null).pronta?.k).toBe("1-1");
  const fr = roteiro(agenda, 10, 2);
  expect(fr.pronta?.k).toBe("2-2");
  expect(fr.abertas).toEqual([1]);
  expect(fr.fala).toContain("negociar um horário");
  expect(roteiro(agenda, 10, 0).abertas).toEqual([0, 1, 2]);
});
test("Pia não antecipa a revisão e sugere desafio após as três cenas", () => {
  const agenda = { "0-0": 10, "0-1": 20, "0-2": 30 };
  expect(roteiro(agenda, 9, null).fala).toContain("desafio sem pistas");
  expect(roteiro(agenda, 10, null).pronta?.i).toBe(0);
  expect(roteiro({ "2-0": 10 }, 9, null).fala).toContain("corrigir um pedido");
});
