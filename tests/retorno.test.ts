import { test, expect } from "bun:test";
import {
  lerAgenda,
  pendentes,
  retornos,
  marcar,
} from "../src/components/sabia/retorno";
import { idiomas, cenas } from "../src/components/sabia/cenas";
test("recupera horários antigos e ignora dados corrompidos", () => {
  expect(lerAgenda("xxx")).toEqual({});
  expect(lerAgenda('{"1-2":300,"0-1":"0","nivel1-2":5,"3-2":10}')).toEqual({
    "1-2": 300,
  });
  expect(
    pendentes({ "1-2": 300, "0-1": 301, "2-2": 100 }, 300).map((x) => x.k),
  ).toEqual(["2-2", "1-2"]);
});
test("alterna contextos e retoma após dificuldade", () => {
  let a: Record<string, number> = {};
  for (const [ok, tempo, vez] of [
    [true, 1, 0],
    [true, 3, 1],
    [true, 7, 0],
    [true, 7, 1],
    [false, 0, 0],
    [true, 1, 1],
  ] as const) {
    a = marcar(
      lerAgenda(JSON.stringify(a)),
      "0-1",
      100,
      ok,
      a["nivel0-1"] ?? 0,
      a["vez0-1"] ?? null,
    );
    expect(a["0-1"]).toBe(100 + (tempo ? tempo * 86400000 : 600000));
    expect(a["vez0-1"]).toBe(vez);
  }
});
test("cada intenção tem duas revisões diferentes em todos os idiomas", () => {
  expect(retornos).toHaveLength(cenas.length);
  retornos.forEach((par, i) => {
    expect(par).toHaveLength(2);
    for (const c of par) expect(c.falas).toHaveLength(idiomas.length);
    idiomas.forEach((_, l) => {
      const falas = par.map((c) => c.falas[l][0]);
      expect(
        new Set([...falas, cenas[i].falas[l][0], cenas[i].falas[l][3]]).size,
      ).toBe(4);
      for (const c of par)
        expect(c.falas[l][1].trim().length).toBeGreaterThan(5);
    });
  });
});
