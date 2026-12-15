type Par = [fala: string, exemplo: string];
type Cena = {
  local: string;
  objetivo: string;
  criterio: string;
  falas: [Par, Par, Par];
};
export const series: [Cena, Cena, Cena][] = [
  [
    {
      local: "No museu",
      objetivo:
        "Você não entendeu a hora da visita guiada. O que diria ao guia?",
      criterio: "Você pediu que o guia repetisse o horário?",
      falas: [
        [
          "The tour starts at a quarter past ten.",
          "Could you repeat the start time, please?",
        ],
        [
          "La visita empieza a las diez y cuarto.",
          "¿Podría repetir la hora de inicio?",
        ],
        [
          "La visite commence à dix heures et quart.",
          "Vous pouvez répéter l’heure de départ ?",
        ],
      ],
    },
    {
      local: "Na livraria",
      objetivo:
        "Você encomendou a edição em português. O que diria ao receber esta?",
      criterio: "Ficou claro que você queria a edição em português?",
      falas: [
        [
          "Here's the English edition.",
          "Sorry, I ordered the Portuguese edition.",
        ],
        [
          "Aquí tiene la edición en inglés.",
          "Perdón, pedí la edición en portugués.",
        ],
        [
          "Voici l’édition en anglais.",
          "Pardon, j’ai commandé la version en portugais.",
        ],
      ],
    },
    {
      local: "Na aula de dança",
      objetivo: "Você só pode na terça. Responda à professora.",
      criterio: "Você propôs a terça como alternativa?",
      falas: [
        ["Can we rehearse on Monday?", "Could we rehearse on Tuesday instead?"],
        ["¿Ensayamos el lunes?", "¿Podemos ensayar el martes mejor?"],
        ["On peut répéter lundi ?", "On pourrait répéter mardi plutôt ?"],
      ],
    },
  ],
  [
    {
      local: "No evento",
      objetivo: "O barulho cobriu o número da sala. Responda à organização.",
      criterio: "Você pediu para ouvir o número da sala outra vez?",
      falas: [
        [
          "The workshop is in room fifty.",
          "Sorry, could you say the room number again?",
        ],
        [
          "El taller es en la sala cincuenta.",
          "Perdón, ¿puede repetir el número de la sala?",
        ],
        [
          "L’atelier est dans la salle cinquante.",
          "Pardon, vous pouvez redire le numéro de la salle ?",
        ],
      ],
    },
    {
      local: "Na floricultura",
      objetivo: "Você pediu flores brancas. Como resolveria a troca?",
      criterio: "A pessoa entenderia que você pediu flores brancas?",
      falas: [
        ["Here are your red flowers.", "Actually, I ordered white flowers."],
        ["Aquí tiene sus flores rojas.", "Disculpe, pedí flores blancas."],
        [
          "Voici vos fleurs rouges.",
          "Excusez-moi, j’ai demandé des fleurs blanches.",
        ],
      ],
    },
    {
      local: "No salão",
      objetivo: "Você só consegue chegar às onze. O que diria?",
      criterio: "Você sugeriu marcar para as onze?",
      falas: [
        ["I have an opening at nine.", "Would eleven work instead?"],
        ["Tengo un hueco a las nueve.", "¿Podría ser a las once?"],
        ["J’ai une place à neuf heures.", "Ce serait possible à onze heures ?"],
      ],
    },
  ],
  [
    {
      local: "Na entrega",
      objetivo: "Você não ouviu o código do armário. Responda ao entregador.",
      criterio: "Você pediu que a pessoa repetisse o código?",
      falas: [
        [
          "Your locker code is six nine two.",
          "Could you repeat the code, please?",
        ],
        [
          "La clave de la taquilla es seis nueve dos.",
          "¿Puede repetir la clave, por favor?",
        ],
        [
          "Le code du casier est six neuf deux.",
          "Vous pouvez répéter le code, s’il vous plaît ?",
        ],
      ],
    },
    {
      local: "Na locadora",
      objetivo: "Você reservou uma bicicleta. O que diria ao atendente?",
      criterio: "A pessoa saberia que sua reserva era de uma bicicleta?",
      falas: [
        ["Your scooter is ready.", "Sorry, I booked a bicycle."],
        ["Su moto ya está lista.", "Perdón, reservé una bicicleta."],
        ["Votre scooter est prêt.", "Pardon, j’ai réservé un vélo."],
      ],
    },
    {
      local: "No estúdio",
      objetivo: "Você só pode tirar as fotos no sábado. Responda ao fotógrafo.",
      criterio: "O fotógrafo recebeu uma proposta para sábado?",
      falas: [
        ["Shall we take the photos on Sunday?", "How about Saturday instead?"],
        ["¿Hacemos las fotos el domingo?", "¿Qué tal el sábado?"],
        ["On fait les photos dimanche ?", "Et si on les faisait samedi ?"],
      ],
    },
  ],
];
export function ordem(serie: number) {
  return [0, 1, 2].map((i) => (i + serie) % 3);
}
