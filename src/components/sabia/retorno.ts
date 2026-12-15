import { cenas, idiomas } from "./cenas";

export const retornos = [
  [
    {
      local: "Na recepção",
      meta: "Você não ouviu o número do quarto. Peça para repetir",
      dica: "Peça para ouvir o número mais uma vez.",
      falas: [
        [
          "You're in room three fifteen.",
          "Sorry, could you repeat the room number?",
        ],
        [
          "Su habitación es la tres quince.",
          "Perdón, ¿puede repetir el número de la habitación?",
        ],
        [
          "Vous avez la chambre trois cent quinze.",
          "Pardon, vous pouvez répéter le numéro de la chambre ?",
        ],
      ],
    },
    {
      local: "Ao telefone",
      meta: "A ligação falhou. Peça para repetir o endereço",
      dica: "Diga qual informação faltou e peça para ouvi-la de novo.",
      falas: [
        [
          "Our address is fourteen King Street.",
          "Could you say the address again, please?",
        ],
        [
          "Estamos en la calle Mayor, catorce.",
          "¿Puede repetir la dirección, por favor?",
        ],
        [
          "Nous sommes au quatorze, rue des Lilas.",
          "Vous pouvez redire l’adresse, s’il vous plaît ?",
        ],
      ],
    },
  ],
  [
    {
      local: "No quiosque",
      meta: "Você pediu chá gelado. Corrija a troca",
      dica: "Diga qual temperatura você pediu.",
      falas: [
        ["Here's your hot tea.", "Sorry, I asked for iced tea."],
        ["Aquí tiene su té caliente.", "Perdón, pedí té frío."],
        ["Voici votre thé chaud.", "Pardon, j’ai commandé un thé glacé."],
      ],
    },
    {
      local: "Na padaria",
      meta: "Você pediu dois pães. Corrija a quantidade",
      dica: "Mencione a quantidade que você pediu.",
      falas: [
        ["One bread roll for you.", "Actually, I ordered two rolls."],
        ["Aquí tiene un panecillo.", "Perdone, pedí dos panecillos."],
        [
          "Voilà votre petit pain.",
          "Excusez-moi, j’ai demandé deux petits pains.",
        ],
      ],
    },
  ],
  [
    {
      local: "No dentista",
      meta: "Você só pode às quatro. Proponha esse horário",
      dica: "Pergunte se há uma vaga no horário que funciona para você.",
      falas: [
        ["Can you come in at three?", "Could I come in at four instead?"],
        ["¿Puede venir a las tres?", "¿Podría ir a las cuatro?"],
        [
          "Vous pouvez venir à quinze heures ?",
          "Est-ce possible à seize heures ?",
        ],
      ],
    },
    {
      local: "Na academia",
      meta: "Você só pode na sexta. Sugira trocar o dia da aula",
      dica: "Faça uma pergunta com o dia que prefere.",
      falas: [
        ["Can we do the class on Thursday?", "How about Friday instead?"],
        ["¿Hacemos la clase el jueves?", "¿Qué tal el viernes?"],
        ["On fait le cours jeudi ?", "Et si on faisait ça vendredi ?"],
      ],
    },
  ],
];
export type Agenda = Record<string, number>;
export function lerAgenda(raw: string | null): Agenda {
  const limpa: Agenda = {};
  try {
    const dados = JSON.parse(raw || "{}");
    for (let l = 0; l < idiomas.length; l++)
      for (let i = 0; i < cenas.length; i++) {
        const k = l + "-" + i;
        if (
          Number.isSafeInteger(dados[k]) &&
          dados[k] > 0 &&
          dados[k] <= 8640000000000000
        ) {
          limpa[k] = dados[k];
          for (const pref of ["vez", "nivel"])
            if ([0, 1, 2].includes(dados[pref + k]))
              limpa[pref + k] = dados[pref + k];
        }
      }
  } catch {
    return {};
  }
  return limpa;
}
export function pendentes(a: Agenda, agora: number) {
  return idiomas
    .flatMap((_, l) => cenas.map((_, i) => ({ l, i, k: l + "-" + i })))
    .filter(({ k }) => a[k] > 0 && a[k] <= agora)
    .sort((x, y) => a[x.k] - a[y.k]);
}
export const dias = [1, 3, 7];
export function marcar(
  a: Agenda,
  k: string,
  agora: number,
  ok: boolean,
  nivel: number,
  vez: number | null,
) {
  return {
    ...a,
    [k]: agora + (ok ? dias[nivel] * 86400000 : 600000),
    ["nivel" + k]: ok ? Math.min(2, nivel + 1) : 0,
    ["vez" + k]: vez === null ? 0 : 1 - vez,
  };
}
