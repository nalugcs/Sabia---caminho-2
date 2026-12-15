import { cenas, idiomas } from "../src/components/sabia/cenas";
import { pendentes, type Agenda } from "../src/components/sabia/retorno";

export const habilidades = [
  "Pedir para repetir",
  "Corrigir um pedido",
  "Negociar um horário",
];
export function roteiro(agenda: Agenda, hora: number, escolha: number | null) {
  const lista = pendentes(agenda, Number.MAX_SAFE_INTEGER);
  const idioma = escolha ?? lista[0]?.l ?? 0;
  const feitas = lista.filter((x) => x.l === idioma);
  const abertas = cenas
    .map((_, i) => i)
    .filter((i) => !agenda[idioma + "-" + i]);
  const pronta = feitas.find((x) => agenda[x.k] <= hora);
  const nome = idiomas[idioma].toLocaleLowerCase("pt-BR");
  const fala = pronta
    ? "Vamos praticar em " +
      nome +
      "? Quero ver como você vai " +
      habilidades[pronta.i].toLocaleLowerCase("pt-BR") +
      " em outra situação."
    : abertas.length
      ? "Minha sugestão em " +
        nome +
        " é " +
        habilidades[abertas[0]].toLocaleLowerCase("pt-BR") +
        ". Vamos tentar juntos?"
      : "Você já ensaiou as três situações em " +
        nome +
        ". Que tal um desafio sem pistas?";
  return { lista, idioma, feitas, abertas, pronta, fala };
}
