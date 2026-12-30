import { describe, expect, test } from "bun:test";

const { pinCorreto, ipDe } = await import("../src/lib/security");

describe("PIN timing-safe", () => {
  test("aceita PIN correto", () => {
    expect(pinCorreto("segredo-longa", "segredo-longa")).toBe(true);
  });

  test("rejeita PIN errado", () => {
    expect(pinCorreto("segredo-longa", "outra-coisa")).toBe(false);
  });

  test("rejeita quando esperado é vazio (RESEARCHER_PIN ausente)", () => {
    expect(pinCorreto("qualquer", "")).toBe(false);
    expect(pinCorreto("", "")).toBe(false);
  });

  test("rejeita entradas gigantes sem lançar erro", () => {
    const gigante = "x".repeat(10_000);
    expect(pinCorreto(gigante, "curto")).toBe(false);
    expect(pinCorreto("curto", gigante)).toBe(false);
  });
});

describe("identificação de origem das tentativas", () => {
  const pedido = (ip: string) => new Request("https://localhost/", {
    headers: { "x-forwarded-for": ip },
  });

  test("ignora cabeçalhos vindos de uma origem sem proxy confiável", () => {
    expect(ipDe(pedido("192.0.2.1"), false)).toBe("local");
    expect(ipDe(pedido("192.0.2.2"), false)).toBe("local");
  });

  test("valida o endereço atribuído pelo proxy e normaliza IPv6", () => {
    expect(ipDe(pedido("192.0.2.1"), true)).toBe("192.0.2.1");
    expect(ipDe(pedido("desconhecido"), true)).toBe("local");
    expect(ipDe(pedido("2001:0DB8:0::1"), true)).toBe(ipDe(pedido("2001:db8::1"), true));
  });
});
