import { type Agenda, pendentes } from "../src/components/sabia/retorno";

// Ordem estável da primeira versão, independente da tradução dos títulos.
const idiomas = ["en", "es", "fr"];
const cenas = ["estacao", "cafeteria", "trabalho"];
const formato = "sabia-agenda-v1";
export const limite = 8192;
export function exportar(agenda: Agenda) {
  const itens = pendentes(agenda, Number.MAX_SAFE_INTEGER).map(
    ({ l, i, k }) => ({
      idioma: idiomas[l],
      cena: cenas[i],
      quando: agenda[k],
      etapa: agenda["nivel" + k] ?? 0,
      variacao: agenda["vez" + k] === 1 ? 1 : 0,
    }),
  );
  return JSON.stringify({ formato, itens }, null, 2);
}

export function importar(texto: string): Agenda {
  if (texto.length > limite) throw Error("Arquivo grande");
  const dados = JSON.parse(texto);
  if (
    dados?.formato !== formato ||
    !Array.isArray(dados.itens) ||
    !dados.itens.length ||
    dados.itens.length > idiomas.length * cenas.length
  )
    throw Error("Formato desconhecido");
  const agenda: Agenda = {};
  for (const { idioma, cena, quando, etapa, variacao } of dados.itens) {
    const l = idiomas.indexOf(idioma),
      i = cenas.indexOf(cena),
      k = l + "-" + i;
    if (
      l < 0 ||
      i < 0 ||
      agenda[k] ||
      !Number.isSafeInteger(quando) ||
      quando <= 0 ||
      quando > 8640000000000000 ||
      ![0, 1, 2].includes(etapa) ||
      ![0, 1].includes(variacao)
    )
      throw Error("Revisão inválida");
    agenda[k] = quando;
    agenda["nivel" + k] = etapa;
    agenda["vez" + k] = variacao;
  }
  return agenda;
}

export function combinar(local: Agenda, recebida: Agenda) {
  const agenda = { ...local };
  const novas = pendentes(recebida, Number.MAX_SAFE_INTEGER).filter(
    ({ k }) => !local[k],
  );
  for (const { k } of novas) {
    for (const prefixo of ["", "nivel", "vez"])
      agenda[prefixo + k] = recebida[prefixo + k];
  }
  return { agenda, novas };
}
