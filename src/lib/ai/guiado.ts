import { frasesDaAula } from "./frases";

// Uma pergunta aberta por tema e uma tarefa de transferência com frases do mesmo catálogo.
const perguntas = [
  [
    "What’s your name and where are you from?",
    "¿Cómo te llamas y de dónde eres?",
    "Comment tu t’appelles et d’où viens-tu ?",
    "Como você se chama e de onde é?",
  ],
  [
    "Who is in your family?",
    "¿Quiénes forman parte de tu familia?",
    "Qui fait partie de ta famille ?",
    "Quem faz parte da sua família?",
  ],
  [
    "What time do you wake up?",
    "¿A qué hora te despiertas?",
    "À quelle heure tu te réveilles ?",
    "A que horas você acorda?",
  ],
  [
    "What do you like to do on weekends?",
    "¿Qué te gusta hacer los fines de semana?",
    "Qu’est-ce que tu aimes faire le week-end ?",
    "O que você gosta de fazer no fim de semana?",
  ],
  [
    "How would you introduce yourself to a new neighbor?",
    "¿Cómo te presentarías a un nuevo vecino?",
    "Comment te présenterais-tu à un nouveau voisin ?",
    "Como você se apresentaria a um novo vizinho?",
  ],
  [
    "What did you do yesterday?",
    "¿Qué hiciste ayer?",
    "Qu’est-ce que tu as fait hier ?",
    "O que você fez ontem?",
  ],
  [
    "What are you going to do tomorrow?",
    "¿Qué vas a hacer mañana?",
    "Qu’est-ce que tu vas faire demain ?",
    "O que você vai fazer amanhã?",
  ],
  [
    "Are you ready to order?",
    "¿Qué te gustaría pedir?",
    "Qu’est-ce que vous voulez commander ?",
    "O que você gostaria de pedir?",
  ],
  [
    "You missed the announcement. What do you ask at the station?",
    "No oíste el anuncio. ¿Qué preguntas en la estación?",
    "Tu n’as pas entendu l’annonce. Que demandes-tu à la gare ?",
    "Você perdeu o anúncio. O que pergunta na estação?",
  ],
  [
    "Your flight was canceled. What will you do now?",
    "Cancelaron tu vuelo. ¿Qué vas a hacer ahora?",
    "Ton vol a été annulé. Que vas-tu faire maintenant ?",
    "Seu voo foi cancelado. O que você vai fazer agora?",
  ],
];
export function praticaGuiada(prompt: string) {
  const idioma = prompt.match(/^Idioma estudado: ([^.]+)/m)?.[1] ?? "Inglês";
  const aula = Number(prompt.match(/^Lição (\d+) /m)?.[1] ?? 1);
  const indice = idioma === "Francês" ? 2 : idioma === "Espanhol" ? 1 : 0;
  const pergunta = perguntas[aula - 1] ?? perguntas[0];
  const frases = frasesDaAula(aula, idioma);
  const semNota = (texto: string) => texto + "\n[NOTA: —]";
  const inicio = prompt.split(
    /\nHistórico recente da conversa:|\nHistórico da atividade:/,
  )[0];
  if (inicio.includes("Gere o feedback final desta atividade.")) {
    const numeros = inicio
      .match(/Métricas oficiais medidas pelo aplicativo[^\n]*\n([\s\S]*)/)?.[1]
      ?.trim()
      .replace(/^- /gm, "")
      .replace(/\n/g, " · ");
    const percentual = Number(numeros?.match(/Acertos:[^%]*?\((\d+)%\)/)?.[1]);
    const proximo =
      percentual < 70
        ? "Reveja as respostas antes de avançar."
        : "Experimente a mesma ideia em outra situação.";
    return [
      numeros,
      proximo,
      "Para praticar, mude um detalhe desta frase: " + frases[0].frase,
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (inicio.includes("Abra a conversa desta lição.")) {
    const pt = /Nível do aluno: A1\./.test(inicio)
      ? " (" + pergunta[3] + ")"
      : "";
    return semNota(
      ["Hello!", "¡Hola!", "Bonjour !"][indice] + " " + pergunta[indice] + pt,
    );
  }
  if (inicio.includes("pediu uma DICA")) {
    const f = frases[aula === 8 ? 3 : aula === 9 ? 4 : 0];
    return semNota(
      "Experimente adaptar este exemplo: " + f.frase + " (" + f.traducao + ")",
    );
  }
  const historico = prompt.split("\nMensagem do aluno:")[0];
  const falas = historico
    .split("\n")
    .filter((l) => l.startsWith("Professora:"));
  const ultimo = falas.at(-1) ?? "";
  const pos = frases.findIndex((f) => ultimo.includes(f.frase));
  const f = frases[(pos + 1) % frases.length];
  const basico = /Nível do aluno: A[12]\./.test(inicio);
  const instrucao = basico
    ? "Mude um detalhe e diga a frase do seu jeito."
    : [
        "Change one detail and ask a follow-up question.",
        "Cambia un detalle y haz otra pregunta.",
        "Change un détail et pose une autre question.",
      ][indice];
  return semNota(
    f.frase + (basico ? " (" + f.traducao + ")" : "") + " " + instrucao,
  );
}
