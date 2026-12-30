import { expect, test } from "bun:test";
import { minutosInformados } from "../src/lib/tempo";
import { microSchema } from "../src/lib/schemas";

test("campo opcional distingue tempo zero, ausência e entrada inválida", () => {
  expect(minutosInformados("")).toBeNull();
  expect(minutosInformados("0")).toBe(0);
  expect(minutosInformados("600")).toBe(600);
  for (const valor of ["601", "1000", "-1", "1.5", "1,5", "abc"]) {
    expect(minutosInformados(valor)).toBeUndefined();
  }
});

test("limites do formulário correspondem ao contrato do questionário", () => {
  for (const n of [0, 1, 599, 600, 601, 999]) {
    expect(minutosInformados(String(n)) !== undefined).toBe(
      microSchema.shape.tempoMin.safeParse(n).success,
    );
  }
});
