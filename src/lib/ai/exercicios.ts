import { frasesDaAula } from "./frases";
// Geração de lotes de exercícios — IA (JSON estrito) com fallback local
// determinístico e linguisticamente correto. O gabarito fica no servidor;
// o cliente só recebe alternativas/palavras/colunas embaralhadas.
// Feedback da autora (nov/2026): mecânicas variadas, progressão de
// dificuldade e precisão linguística como requisito fundamental.

import { gerarTexto } from "./providers";
import {
  promptGerarExercicios,
  type ContextoAula,
  type TipoExercicio,
} from "./prompts";
import { embaralhar, normalizar } from "@/lib/avaliacao";

export interface ExercicioGerado {
  tipo: TipoExercicio;
  dificuldade: "facil" | "medio" | "dificil";
  enunciado: string;
  alternativas?: string[]; // multipla (embaralhadas)
  palavras?: string[]; // ordenar: banco de palavras (embaralhado)
  pares?: [string, string][]; // associar
  gabarito: string; // multipla/digitada/ordenar: texto; associar: JSON dos pares
  tolerancias?: string[];
  dica: string;
  explicacao: string;
}

const DIFICULDADES = ["facil", "medio", "dificil"] as const;

// ---------- Extração robusta de JSON ----------

export function extrairJSON(texto: string): unknown {
  const semCerca = texto
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();
  try {
    return JSON.parse(semCerca);
  } catch {
    // tenta entre a primeira "{" e a última "}"
    const ini = semCerca.indexOf("{");
    const fim = semCerca.lastIndexOf("}");
    if (ini !== -1 && fim > ini) {
      try {
        return JSON.parse(semCerca.slice(ini, fim + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function dificuldadeValida(d: unknown): d is ExercicioGerado["dificuldade"] {
  return (
    typeof d === "string" && (DIFICULDADES as readonly string[]).includes(d)
  );
}

/** Normaliza/valida um exercício vindo da IA; null se inválido. */
function validarExercicio(
  bruto: Record<string, unknown>,
): ExercicioGerado | null {
  const tipo = bruto.tipo;
  if (
    tipo !== "multipla" &&
    tipo !== "digitada" &&
    tipo !== "ordenar" &&
    tipo !== "associar"
  )
    return null;
  const enunciado =
    typeof bruto.enunciado === "string" ? bruto.enunciado.trim() : "";
  if (!enunciado) return null;
  const dificuldade = dificuldadeValida(bruto.dificuldade)
    ? bruto.dificuldade
    : "medio";
  const dica =
    typeof bruto.dica === "string" && bruto.dica.trim()
      ? bruto.dica.trim()
      : "Releia o conteúdo da lição e tente de novo.";
  const explicacao =
    typeof bruto.explicacao === "string" && bruto.explicacao.trim()
      ? bruto.explicacao.trim()
      : "Esta é a forma correta segundo o conteúdo da lição.";

  if (tipo === "multipla") {
    const alts = Array.isArray(bruto.alternativas)
      ? bruto.alternativas.filter(
          (a): a is string => typeof a === "string" && a.trim().length > 0,
        )
      : [];
    const gab = typeof bruto.gabarito === "string" ? bruto.gabarito.trim() : "";
    if (
      alts.length < 2 ||
      !gab ||
      !alts.includes(gab) ||
      new Set(alts.map(normalizar)).size !== alts.length
    )
      return null;
    return {
      tipo,
      dificuldade,
      enunciado,
      alternativas: embaralhar(alts),
      gabarito: gab,
      dica,
      explicacao,
    };
  }
  if (tipo === "digitada") {
    const gab = typeof bruto.gabarito === "string" ? bruto.gabarito.trim() : "";
    if (!gab) return null;
    const tol = Array.isArray(bruto.tolerancias)
      ? bruto.tolerancias.filter(
          (t): t is string => typeof t === "string" && t.trim().length > 0,
        )
      : [];
    return {
      tipo,
      dificuldade,
      enunciado,
      gabarito: gab,
      tolerancias: tol,
      dica,
      explicacao,
    };
  }
  if (tipo === "ordenar") {
    const gab = typeof bruto.gabarito === "string" ? bruto.gabarito.trim() : "";
    let palavras = Array.isArray(bruto.palavras)
      ? bruto.palavras.filter(
          (p): p is string => typeof p === "string" && p.trim().length > 0,
        )
      : [];
    if (!gab) return null;
    if (
      palavras.map(normalizar).sort().join(" ") !==
      gab.split(/\s+/).map(normalizar).sort().join(" ")
    ) {
      palavras = gab.split(/\s+/).filter(Boolean);
    }
    if (
      palavras.length < 2 ||
      palavras.length > 24 ||
      palavras.some((p) => p.length > 200)
    )
      return null;
    return {
      tipo,
      dificuldade,
      enunciado,
      palavras: embaralhar(palavras),
      gabarito: gab,
      dica,
      explicacao,
    };
  }
  // associar
  const paresBrutos = Array.isArray(bruto.pares) ? bruto.pares : [];
  const pares: [string, string][] = [];
  for (const p of paresBrutos) {
    if (
      Array.isArray(p) &&
      p.length === 2 &&
      typeof p[0] === "string" &&
      typeof p[1] === "string" &&
      p[0].trim() &&
      p[1].trim()
    ) {
      pares.push([p[0].trim(), p[1].trim()]);
    }
  }
  if (
    pares.length < 2 ||
    pares.length > 12 ||
    [0, 1].some(
      (i) =>
        new Set(pares.map((p) => normalizar(p[i]))).size !== pares.length ||
        pares.some((p) => p[i].length > 200),
    )
  )
    return null;
  // gabarito normalizado como pares nomeados ({esq, dir}) — mesmo formato que a rota de resposta espera
  return {
    tipo,
    dificuldade,
    enunciado,
    pares,
    gabarito: JSON.stringify(pares.map(([esq, dir]) => ({ esq, dir }))),
    dica,
    explicacao,
  };
}

/** Ordena o lote com progressão de dificuldade (estável dentro da faixa). */
function ordenarProgressao(lote: ExercicioGerado[]): ExercicioGerado[] {
  const peso = { facil: 0, medio: 1, dificil: 2 } as const;
  return [...lote].sort((a, b) => peso[a.dificuldade] - peso[b.dificuldade]);
}

// ---------- Fallback local determinístico (linguisticamente correto) ----------

function fallbackLocalExercicios(
  ctx: ContextoAula,
  quantidade: number,
  modo: string,
): ExercicioGerado[] {
  const frases = embaralhar(frasesDaAula(ctx.aula, ctx.idioma));
  const lote: ExercicioGerado[] = [];
  const jogo = modo === "jogo";
  for (let i = 0; i < quantidade; i++) {
    const f = frases[i % frases.length];
    const limpa = f.frase.replace(/[.?!¿]/g, "").trim();
    const explicacao = f.frase + " · " + f.traducao;
    if (i < 3) {
      const outras = frases
        .filter((x) => x.palavra !== f.palavra)
        .map((x) => x.palavra);
      const alternativas = embaralhar([
        f.palavra,
        ...embaralhar([...new Set(outras)]).slice(0, 2),
      ]);
      lote.push({
        tipo: "multipla",
        dificuldade: "facil",
        enunciado: f.lacuna + " · " + f.traducao,
        alternativas,
        gabarito: f.palavra,
        dica: "Procure a palavra que completa o sentido da tradução.",
        explicacao,
      });
    } else if (i < 5) {
      const palavras = limpa.split(/\s+/);
      const banco = embaralhar(palavras);
      if (banco.join(" ") === limpa) banco.push(banco.shift()!);
      lote.push({
        tipo: "ordenar",
        dificuldade: "medio",
        enunciado: "Monte a frase em " + ctx.idioma + " · " + f.traducao,
        palavras: banco,
        gabarito: limpa,
        dica: "A primeira palavra é “" + palavras[0] + "”.",
        explicacao,
      });
    } else if (jogo && i >= 8) {
      const pares: [string, string][] = frases
        .slice(((i - 8) % 2) * 3, (((i - 8) % 2) + 1) * 3)
        .map((x) => [x.frase, x.traducao]);
      lote.push({
        tipo: "associar",
        dificuldade: "dificil",
        enunciado: "Ligue cada frase à sua tradução.",
        pares,
        gabarito: JSON.stringify(pares.map(([esq, dir]) => ({ esq, dir }))),
        dica: "Comece pela expressão que você reconhece e deixe a mais difícil por último.",
        explicacao:
          "Leia cada par em voz alta e depois tente lembrar a tradução.",
      });
    } else {
      const gabarito = jogo ? limpa : f.palavra;
      lote.push({
        tipo: "digitada",
        dificuldade: i < 7 ? "medio" : "dificil",
        enunciado: jogo
          ? "Escreva em " + ctx.idioma + " · " + f.traducao
          : "Complete a lacuna · " + f.lacuna + " · " + f.traducao,
        gabarito,
        tolerancias: [f.frase],
        dica: jogo
          ? "Comece com “" + limpa.split(" ")[0] + "”."
          : "A palavra começa com “" + f.palavra[0] + "”.",
        explicacao,
      });
    }
  }
  return lote;
}

// ---------- Orquestração: IA → fallback ----------

export interface LoteExercicios {
  exercicios: ExercicioGerado[];
  provedor: "google" | "groq" | "local";
}

export async function gerarLoteExercicios(
  ctx: ContextoAula,
  quantidade: number,
  modo: string,
): Promise<LoteExercicios> {
  try {
    const { texto, provedor } = await gerarTexto(
      promptGerarExercicios(ctx, quantidade, modo),
      {
        temperatura: 0.4,
      },
    );
    const json = extrairJSON(texto);
    if (
      json &&
      typeof json === "object" &&
      Array.isArray((json as Record<string, unknown>).exercicios)
    ) {
      const validos = (
        (json as Record<string, unknown>).exercicios as Record<
          string,
          unknown
        >[]
      )
        .map(validarExercicio)
        .filter((e): e is ExercicioGerado => e !== null);
      if (validos.length >= Math.ceil(quantidade / 2)) {
        // complementa com fallback se a IA devolveu menos que o pedido
        const faltam = quantidade - validos.length;
        const complemento =
          faltam > 0 ? fallbackLocalExercicios(ctx, faltam, modo) : [];
        return {
          exercicios: ordenarProgressao([...validos, ...complemento]).slice(
            0,
            quantidade,
          ),
          provedor,
        };
      }
    }
  } catch {
    // segue para o fallback — a lição nunca para
  }
  return {
    exercicios: fallbackLocalExercicios(ctx, quantidade, modo),
    provedor: "local",
  };
}

export { fallbackLocalExercicios };
