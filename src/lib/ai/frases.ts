// Português, inglês, espanhol, francês. Os colchetes marcam a lacuna de cada idioma.
const temas: Record<number, [string, string, string, string][]> = {
  1: [
    [
      "Meu nome é Ana.",
      "My [name] is Ana.",
      "Me [llamo] Ana.",
      "Je [m'appelle] Ana.",
    ],
    [
      "Eu sou do Brasil.",
      "I am from [Brazil].",
      "Soy de [Brasil].",
      "Je viens du [Brésil].",
    ],
    [
      "Tenho trinta anos.",
      "I am [thirty] years old.",
      "Tengo [treinta] años.",
      "J'ai [trente] ans.",
    ],
    [
      "Onde você mora?",
      "Where do you [live]?",
      "¿Dónde [vives]?",
      "Où est-ce que tu [habites] ?",
    ],
    [
      "Estou aprendendo francês.",
      "I am [learning] French.",
      "Estoy [aprendiendo] francés.",
      "J'apprends le [français].",
    ],
    [
      "Você fala português?",
      "Do you [speak] Portuguese?",
      "¿Hablas [portugués]?",
      "Tu parles [portugais] ?",
    ],
  ],
  2: [
    [
      "Tenho duas irmãs.",
      "I have two [sisters].",
      "Tengo dos [hermanas].",
      "J'ai deux [sœurs].",
    ],
    [
      "Meu irmão mora aqui.",
      "My [brother] lives here.",
      "Mi [hermano] vive aquí.",
      "Mon [frère] habite ici.",
    ],
    [
      "Minha mãe é professora.",
      "My [mother] is a teacher.",
      "Mi [madre] es profesora.",
      "Ma [mère] est enseignante.",
    ],
    [
      "Meu pai cozinha bem.",
      "My [father] cooks well.",
      "Mi [padre] cocina bien.",
      "Mon [père] cuisine bien.",
    ],
    [
      "Minha avó adora ler.",
      "My [grandmother] loves reading.",
      "A mi [abuela] le encanta leer.",
      "Ma [grand-mère] adore lire.",
    ],
    [
      "Você tem filhos?",
      "Do you have [children]?",
      "¿Tienes [hijos]?",
      "Tu as des [enfants] ?",
    ],
  ],
  3: [
    [
      "Acordo às sete horas.",
      "I wake up at [seven].",
      "Me despierto a las [siete].",
      "Je me réveille à [sept] heures.",
    ],
    [
      "Tomo café da manhã em casa.",
      "I have [breakfast] at home.",
      "Desayuno en [casa].",
      "Je prends mon petit déjeuner à la [maison].",
    ],
    [
      "Vou trabalhar de ônibus.",
      "I go to work by [bus].",
      "Voy al trabajo en [autobús].",
      "Je vais au travail en [bus].",
    ],
    [
      "Almoço ao meio-dia.",
      "I have lunch at [noon].",
      "Almuerzo al [mediodía].",
      "Je déjeune à [midi].",
    ],
    [
      "Leio antes de dormir.",
      "I [read] before bed.",
      "Leo [antes] de dormir.",
      "Je lis [avant] de dormir.",
    ],
    [
      "A que horas você janta?",
      "What time do you have [dinner]?",
      "¿A qué hora [cenas]?",
      "À quelle heure tu [dînes] ?",
    ],
  ],
  4: [
    [
      "Prefiro chá.",
      "I prefer [tea].",
      "Prefiero el [té].",
      "Je préfère le [thé].",
    ],
    [
      "Gosto de música.",
      "I like [music].",
      "Me gusta la [música].",
      "J'aime la [musique].",
    ],
    [
      "Você gosta de dançar?",
      "Do you like [dancing]?",
      "¿Te gusta [bailar]?",
      "Tu aimes [danser] ?",
    ],
    [
      "Adoro nadar.",
      "I love [swimming].",
      "Me encanta [nadar].",
      "J'adore [nager].",
    ],
    [
      "Não gosto de café.",
      "I don't like [coffee].",
      "No me gusta el [café].",
      "Je n'aime pas le [café].",
    ],
    [
      "Qual é sua cor favorita?",
      "What is your [favorite] color?",
      "¿Cuál es tu color [favorito]?",
      "Quelle est ta couleur [préférée] ?",
    ],
  ],
  6: [
    [
      "Ontem eu estudei.",
      "I [studied] yesterday.",
      "Ayer [estudié].",
      "Hier, j'ai [étudié].",
    ],
    [
      "Nós vimos um filme.",
      "We [watched] a movie.",
      "Vimos una [película].",
      "Nous avons vu un [film].",
    ],
    [
      "Eu perdi o ônibus.",
      "I [missed] the bus.",
      "Perdí el [autobús].",
      "J'ai raté le [bus].",
    ],
    [
      "Ela comprou pão.",
      "She [bought] bread.",
      "Ella [compró] pan.",
      "Elle a [acheté] du pain.",
    ],
    [
      "Você dormiu bem?",
      "Did you [sleep] well?",
      "¿Dormiste [bien]?",
      "Tu as bien [dormi] ?",
    ],
    [
      "Eu terminei o livro.",
      "I [finished] the book.",
      "Terminé el [libro].",
      "J'ai fini le [livre].",
    ],
  ],
  7: [
    [
      "Amanhã vou trabalhar.",
      "I am going to work [tomorrow].",
      "Mañana voy a [trabajar].",
      "Demain, je vais [travailler].",
    ],
    [
      "Vamos viajar em julho.",
      "We are going to travel in [July].",
      "Vamos a viajar en [julio].",
      "Nous allons voyager en [juillet].",
    ],
    [
      "Ela vai ligar mais tarde.",
      "She will [call] later.",
      "Ella va a [llamar] más tarde.",
      "Elle va [appeler] plus tard.",
    ],
    [
      "Vou visitar meus pais.",
      "I am going to [visit] my parents.",
      "Voy a visitar a mis [padres].",
      "Je vais rendre visite à mes [parents].",
    ],
    [
      "O que você vai fazer?",
      "What are you [going] to do?",
      "¿Qué vas a [hacer]?",
      "Qu'est-ce que tu vas [faire] ?",
    ],
    [
      "Vou reservar uma mesa.",
      "I will book a [table].",
      "Voy a [reservar] una mesa.",
      "Je vais [réserver] une table.",
    ],
  ],
  8: [
    [
      "Quanto custa esta camisa?",
      "How much is this [shirt]?",
      "¿Cuánto cuesta esta [camisa]?",
      "Combien coûte cette [chemise] ?",
    ],
    [
      "Posso pagar com cartão?",
      "Can I pay by [card]?",
      "¿Puedo pagar con [tarjeta]?",
      "Je peux payer par [carte] ?",
    ],
    [
      "Uma mesa para dois, por favor.",
      "A [table] for two, please.",
      "Una [mesa] para dos, por favor.",
      "Une [table] pour deux, s'il vous plaît.",
    ],
    [
      "Gostaria de água.",
      "I would like some [water].",
      "Quisiera [agua].",
      "Je voudrais de [l'eau].",
    ],
    [
      "Pedi chá, sem açúcar.",
      "I ordered tea without [sugar].",
      "Pedí té sin [azúcar].",
      "J'ai commandé du thé sans [sucre].",
    ],
    [
      "A conta, por favor.",
      "The [bill], please.",
      "La [cuenta], por favor.",
      "[L'addition], s'il vous plaît.",
    ],
  ],
  9: [
    [
      "Onde fica a estação?",
      "Where is the [station]?",
      "¿Dónde está la [estación]?",
      "Où est la [gare] ?",
    ],
    [
      "Meu voo está atrasado.",
      "My [flight] is delayed.",
      "Mi [vuelo] está retrasado.",
      "Mon [vol] est en retard.",
    ],
    [
      "Tenho uma reserva.",
      "I have a [reservation].",
      "Tengo una [reserva].",
      "J'ai une [réservation].",
    ],
    [
      "Qual é o portão de embarque?",
      "Which is the boarding [gate]?",
      "¿Cuál es la puerta de [embarque]?",
      "Quelle est la porte [d'embarquement] ?",
    ],
    [
      "Você pode repetir o número?",
      "Can you repeat the [number]?",
      "¿Puedes repetir el [número]?",
      "Tu peux répéter le [numéro] ?",
    ],
    [
      "A que horas sai o trem?",
      "What time does the [train] leave?",
      "¿A qué hora sale el [tren]?",
      "À quelle heure part le [train] ?",
    ],
  ],
};
export function frasesDaAula(aula: number, idioma: string) {
  const coluna = idioma === "Francês" ? 3 : idioma === "Espanhol" ? 2 : 1;
  const revisao = aula === 5 ? [1, 2, 3, 4] : [6, 7, 8, 9];
  const linhas = temas[aula] ?? revisao.flatMap((n) => temas[n].slice(0, 2));
  return linhas.map((linha) => {
    const modelo = linha[coluna];
    return {
      traducao: linha[0],
      frase: modelo.replace(/[\[\]]/g, ""),
      lacuna: modelo.replace(/\[.+?\]/, "____"),
      palavra: modelo.match(/\[(.+?)\]/)![1],
    };
  });
}
