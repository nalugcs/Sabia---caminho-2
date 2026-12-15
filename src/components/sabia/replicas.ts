// A primeira réplica acompanha o ensaio. As demais seguem as duas revisões.
type Fala = [pergunta: string, inicio: string, exemplo: string];
type Replica = {
  meta: string;
  dica: string;
  conferir: string;
  falas: [Fala, Fala, Fala];
};
export const replicas: [Replica, Replica, Replica][] = [
  [
    {
      meta: "Você ouviu B20. Confirme o portão correto, B12",
      dica: "Diga o número que quer confirmar, com entonação de pergunta.",
      conferir: "A pessoa saberia que você quer confirmar o portão B12?",
      falas: [
        [
          "Gate B twelve. Did you get that?",
          "Just to check…",
          "Just to check, is that B twelve?",
        ],
        [
          "Puerta B doce. ¿Lo has oído?",
          "Entonces…",
          "Entonces, ¿es la puerta B doce?",
        ],
        [
          "Porte B douze. Vous avez entendu ?",
          "C’est bien…",
          "C’est bien la porte B douze ?",
        ],
      ],
    },
    {
      meta: "Confirme se o quarto 315 fica no terceiro andar",
      dica: "Pergunte pelo andar e inclua o número do quarto.",
      conferir: "Você confirmou o andar sem confundir os dois números?",
      falas: [
        [
          "Room three fifteen. The lift is on your left.",
          "Is room…",
          "Is room three fifteen on the third floor?",
        ],
        [
          "Habitación tres quince. El ascensor está a la izquierda.",
          "¿La habitación…",
          "¿La habitación tres quince está en la tercera planta?",
        ],
        [
          "Chambre trois cent quinze. L’ascenseur est à gauche.",
          "La chambre…",
          "La chambre trois cent quinze est au troisième étage ?",
        ],
      ],
    },
    {
      meta: "Peça que enviem o endereço por mensagem",
      dica: "Agora peça a informação por escrito.",
      conferir: "Ficou claro que você quer receber o endereço por mensagem?",
      falas: [
        [
          "The line is breaking up again.",
          "Could you text…",
          "Could you text me the address?",
        ],
        [
          "Se vuelve a cortar la llamada.",
          "¿Me puede enviar…",
          "¿Me puede enviar la dirección por mensaje?",
        ],
        [
          "Ça coupe encore.",
          "Vous pouvez m’envoyer…",
          "Vous pouvez m’envoyer l’adresse par SMS ?",
        ],
      ],
    },
  ],
  [
    {
      meta: "O chá acabou. Peça água sem gás",
      dica: "Diga qual bebida aceita no lugar do chá.",
      conferir: "Você especificou que quer água sem gás?",
      falas: [
        [
          "We're out of tea. What else would you like?",
          "Could I have…",
          "Could I have still water, please?",
        ],
        [
          "No queda té. ¿Qué le apetece tomar?",
          "Quisiera…",
          "Quisiera agua sin gas, por favor.",
        ],
        [
          "On n’a plus de thé. Que voulez-vous à la place ?",
          "Je voudrais…",
          "Je voudrais de l’eau plate, s’il vous plaît.",
        ],
      ],
    },
    {
      meta: "Aceite a troca e peça o chá sem açúcar",
      dica: "Agradeça e mencione o ingrediente que quer evitar.",
      conferir: "A pessoa entendeu que deve preparar o chá sem açúcar?",
      falas: [
        [
          "I'll bring iced tea. With sugar?",
          "Thanks, but…",
          "Thanks, but no sugar, please.",
        ],
        [
          "Le traigo té frío. ¿Con azúcar?",
          "Gracias, pero…",
          "Gracias, pero sin azúcar, por favor.",
        ],
        [
          "Je vous apporte un thé glacé. Avec du sucre ?",
          "Merci, mais…",
          "Merci, mais sans sucre, s’il vous plaît.",
        ],
      ],
    },
    {
      meta: "Aceite um pão integral no lugar do segundo pão branco",
      dica: "Confirme a troca e diga quantos pães de cada tipo quer.",
      conferir: "Seu pedido ficou com um pão de cada tipo?",
      falas: [
        [
          "Only one white roll left. Is whole wheat okay?",
          "Yes, one…",
          "Yes, one white and one whole wheat, please.",
        ],
        [
          "Solo queda un panecillo blanco. ¿Le va bien uno integral?",
          "Sí, uno…",
          "Sí, uno blanco y uno integral, por favor.",
        ],
        [
          "Il reste un seul pain blanc. Un pain complet, ça vous va ?",
          "Oui, un…",
          "Oui, un pain blanc et un pain complet, s’il vous plaît.",
        ],
      ],
    },
  ],
  [
    {
      meta: "Aceite às quatro e pergunte onde se encontrar",
      dica: "Confirme o horário antes de perguntar pelo lugar.",
      conferir:
        "Você combinou tanto o horário quanto a próxima decisão sobre o lugar?",
      falas: [
        [
          "Four works for me!",
          "Great! Where…",
          "Great! Where should we meet at four?",
        ],
        [
          "¡A las cuatro me viene bien!",
          "¡Genial! ¿Dónde…",
          "¡Genial! ¿Dónde quedamos a las cuatro?",
        ],
        [
          "Quatre heures, ça me va !",
          "Super ! On…",
          "Super ! On se retrouve où à quatre heures ?",
        ],
      ],
    },
    {
      meta: "Hoje não há vaga. Pergunte se amanhã às quatro está livre",
      dica: "Mantenha a hora e mude só o dia.",
      conferir: "Você deixou claro o novo dia e o horário?",
      falas: [
        [
          "We're fully booked today.",
          "What about…",
          "What about tomorrow at four?",
        ],
        ["Hoy no tenemos huecos.", "¿Y mañana…", "¿Y mañana a las cuatro?"],
        [
          "On est complets aujourd’hui.",
          "Et demain…",
          "Et demain à seize heures ?",
        ],
      ],
    },
    {
      meta: "Escolha a aula de sexta pela manhã",
      dica: "Repita o dia e escolha uma parte do dia.",
      conferir: "A pessoa saberia em qual turno reservar sua aula?",
      falas: [
        ["Friday morning or afternoon?", "Friday…", "Friday morning, please."],
        [
          "¿El viernes por la mañana o por la tarde?",
          "El viernes…",
          "El viernes por la mañana, por favor.",
        ],
        [
          "Vendredi matin ou après-midi ?",
          "Vendredi…",
          "Vendredi matin, s’il vous plaît.",
        ],
      ],
    },
  ],
];
export const conferir = [
  [
    "Seu pedido deixa claro que você quer ouvir o anúncio de novo?",
    "Você pediu para repetir o número do quarto?",
    "Ficou claro que você precisa ouvir o endereço novamente?",
  ],
  [
    "A pessoa entendeu que você pediu chá?",
    "Você explicou que queria o chá gelado?",
    "Você disse que pediu dois pães?",
  ],
  [
    "Você sugeriu as quatro em vez das três?",
    "A recepção entenderia que você quer uma consulta às quatro?",
    "Você propôs sexta no lugar de quinta?",
  ],
];
