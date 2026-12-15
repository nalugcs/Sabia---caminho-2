"use client";
import { useState } from "react";
import { equivalentes } from "@/lib/avaliacao";
import { Pia } from "./Pia";
import type { Exercicio } from "./tipos";

type Cartao = { pergunta: string; referencia: string };
function cartoes(e: Exercicio): Cartao[] {
  if (!e.respondida || e.correta || !e.gabarito) return [];
  if (e.tipo !== "associar")
    return [{ pergunta: e.enunciado, referencia: e.gabarito }];
  const respostas = Array.isArray(e.respostaAluno) ? e.respostaAluno : [];
  const pares = JSON.parse(e.gabarito) as (
    [string, string] | { esq: string; dir: string }
  )[];
  return pares.flatMap((par) => {
    const [origem, destino] = Array.isArray(par) ? par : [par.esq, par.dir];
    if (respostas.some((r) => r.esq === origem && r.dir === destino)) return [];
    return [
      {
        pergunta: "Como você diria no idioma da lição? " + destino,
        referencia: origem,
      },
    ];
  });
}

export function Revisar({ lista }: { lista: Exercicio[] }) {
  const erros = lista.flatMap(cartoes);
  const [fila, mudar] = useState<Cartao[]>([]);
  const [texto, digitar] = useState("");
  const [revelar, mostrar] = useState(false);
  const [terminou, finalizar] = useState(false);
  const atual = fila[0];
  if (!erros.length)
    return (
      <Pia
        feliz
        fala="Você acertou todas! Agora escolha uma frase e use na conversa."
        dica="Troque o lugar ou o horário da frase para criar outro exemplo."
      />
    );
  if (!atual)
    return (
      <div className="max-w-md">
        <Pia
          feliz={terminou}
          fala={
            terminou
              ? "Você revisou todos os trechos. Sua nota original foi mantida."
              : "Vamos praticar só o que faltou? Esta rodada não muda sua nota."
          }
          dica="Tente escrever sem consultar o gabarito e compare depois."
        />
        <button
          type="button"
          className="underline font-semibold text-verde p-2"
          onClick={() => mudar(erros)}
        >
          {terminou ? "Revisar novamente" : "Revisar com a Pia"} ({erros.length}
          )
        </button>
      </div>
    );
  const igual = equivalentes(texto, atual.referencia);
  function seguir(repetir: boolean) {
    const proximas = fila.slice(1);
    if (repetir) proximas.push(atual);
    mudar(proximas);
    digitar("");
    mostrar(false);
    finalizar(!proximas.length);
  }
  return (
    <form
      className="w-full max-w-md bg-white mt-4 p-5 rounded-2xl text-left text-verde"
      onSubmit={(e) => {
        e.preventDefault();
        if (texto.trim() && !revelar) mostrar(true);
      }}
    >
      <p className="text-sm font-semibold">
        Revisão sem nota · Restam {fila.length}
      </p>
      <Pia
        key={atual.pergunta + String(revelar)}
        feliz={revelar && igual}
        fala={
          revelar
            ? igual
              ? "Você lembrou!"
              : "Compare as duas versões. A sua pode ter outra formulação."
            : "Escreva de memória. Se precisar, peça uma pista."
        }
        dica={
          "Comece com “" +
          atual.referencia.slice(0, 1) +
          "”. Leia a frase em voz alta antes de escrever."
        }
      />
      <p className="text-sm mb-2">{atual.pergunta}</p>
      <input
        className="border rounded-xl w-full p-3"
        aria-label="Resposta de revisão"
        maxLength={2000}
        readOnly={revelar}
        value={texto}
        onChange={(e) => digitar(e.target.value)}
        autoComplete="off"
      />
      {!revelar ? (
        <button
          disabled={!texto.trim()}
          className="rounded-full px-5 py-3 mt-3 text-white bg-verde disabled:opacity-50"
        >
          Comparar
        </button>
      ) : (
        <>
          <p role="status" className="my-3 break-words">
            Referência · <strong>{atual.referencia}</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="bg-verde text-white rounded-full px-4 py-2"
              onClick={() => seguir(false)}
            >
              Já lembrei
            </button>
            <button
              type="button"
              className="underline px-2"
              onClick={() => seguir(true)}
            >
              Repetir no fim
            </button>
          </div>
        </>
      )}
    </form>
  );
}
