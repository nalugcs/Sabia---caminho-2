import { expect, test } from "bun:test";
import { cenas, idiomas, vozes } from "../src/components/sabia/cenas";
import { gerarCodigoParticipante } from "../src/lib/pesquisa";
import { recuperarSchema } from "../src/lib/schemas";

test("cada cena tem duas situações e uma resposta de referência por idioma", () => {
  expect(vozes.length).toBe(idiomas.length);
  for (const cena of cenas) {
    expect(cena.titulo).not.toBe(cena.depois);
    expect(cena.falas.length).toBe(idiomas.length);
    for (const roteiro of cena.falas) {
      expect(roteiro).toHaveLength(5);
      expect(roteiro.every((fala) => fala.trim().length > 0)).toBe(true);
      expect(roteiro[1]).not.toBe(roteiro[2]);
      expect(roteiro[0]).not.toBe(roteiro[3]);
    }
  }
});

test("o cadastro usa 12 símbolos e a recuperação aceita também códigos legados", () => {
  const code = gerarCodigoParticipante();
  expect(code).toMatch(/^SAB-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{12}$/);
  expect(recuperarSchema.parse({ code: code.toLowerCase() }).code).toBe(code);
  expect(recuperarSchema.parse({ code: "SAB-K7QP" }).code).toBe("SAB-K7QP");
});
