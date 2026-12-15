"use client";
import {
  useImperativeHandle,
  type Ref,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Volume2, X } from "lucide-react";
import { replicas, conferir } from "./replicas";
import { Voz } from "./Voz";
import { Pia } from "./Pia";
import { cenas, idiomas, vozes } from "./cenas";

import {
  type Agenda,
  lerAgenda,
  pendentes,
  marcar,
  retornos,
  dias,
} from "./retorno";
const acao =
  "block w-full rounded-2xl bg-verde text-creme p-3 font-semibold hover:opacity-90";
const opcao =
  "block w-full rounded-2xl bg-white border border-verde/25 p-3 text-left hover:border-verde";
const chave = "sabia:ensaio:1";
export type AbrirCena = (
  cena: number,
  idioma: number,
  revisar: boolean,
) => void;
export function Ensaio({ atalho }: { atalho?: Ref<AbrirCena> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [idioma, trocar] = useState(0);
  const [original, registrarInicio] = useState<Agenda>({});
  const rodada = useRef(0);
  const [agenda, salvar] = useState<Agenda>({});
  const [indice, abrir] = useState(-1);
  const [voz, usarVoz] = useState(false);
  const [fase, ir] = useState(0);
  const [erro, errar] = useState(false);
  const [extra, continuar] = useState(false);
  const [frase, escrever] = useState("");
  const [aviso, avisar] = useState("");
  const [agora, atualizar] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (!dialog.current?.open) return;
    dialog.current.scrollTop = 0;
    titulo.current?.focus({ preventScroll: true });
  }, [indice, fase, erro]);
  const cena = cenas[indice];
  const texto = cena?.falas[idioma];
  const id = (i: number) => idioma + "-" + i;
  const [revisao, definir] = useState<{ vez: number; nivel: number } | null>(
    null,
  );
  const desafio = revisao ? retornos[indice][revisao.vez] : null;
  const variacao = revisao ? revisao.vez + 1 : 0;
  const replica = extra ? replicas[indice][variacao] : null;
  const pergunta =
    replica?.falas[idioma][0] ??
    desafio?.falas[idioma][0] ??
    texto?.[fase < 2 ? 0 : 3];
  const exemplo =
    replica?.falas[idioma][2] ?? desafio?.falas[idioma][1] ?? texto?.[4];
  const pista =
    replica?.dica ??
    desafio?.dica ??
    [
      cena?.pista,
      "Mencione o chá. A pessoa ofereceu uma limonada.",
      cena?.pista,
    ][indice];
  const inicio =
    replica?.falas[idioma][1] ??
    exemplo?.split(" ").slice(0, 2).join(" ") + "…";
  const fila = pendentes(agenda, agora);
  const proxima = fila[0];
  const intervalo = dias[revisao?.nivel ?? 0];
  useEffect(() => {
    function carregar() {
      atualizar(Date.now());
      try {
        salvar(lerAgenda(localStorage.getItem(chave)));
      } catch {}
    }
    const timer = setInterval(() => atualizar(Date.now()), 15000);
    const inicial = setTimeout(carregar, 0);
    window.addEventListener("storage", carregar);
    window.addEventListener("sabia-agenda", carregar);
    window.addEventListener("focus", carregar);
    return () => {
      clearTimeout(inicial);
      clearInterval(timer);
      window.removeEventListener("storage", carregar);
      window.removeEventListener("sabia-agenda", carregar);
      window.removeEventListener("focus", carregar);
    };
  }, []);
  function iniciar(i: number, revisitar = false, l = idioma) {
    rodada.current++;
    registrarInicio(agenda);
    const k = l + "-" + i;
    continuar(false);
    trocar(l);
    definir(
      revisitar
        ? {
            vez: agenda["vez" + k] === 1 ? 1 : 0,
            nivel: agenda["nivel" + k] ?? 0,
          }
        : null,
    );
    window.speechSynthesis?.cancel();
    usarVoz(false);
    abrir(i);
    ir(revisitar ? 2 : 0);
    errar(false);
    escrever("");
    avisar("");
    atualizar(Date.now());
    dialog.current?.scrollTo(0, 0);
  }
  useImperativeHandle(atalho, () => (i, l, revisitar) => {
    iniciar(i, revisitar, l);
    dialog.current?.showModal();
  });
  function ouvir(t: string) {
    try {
      dialog.current?.querySelectorAll("audio").forEach((a) => a.pause());
      const audio = new SpeechSynthesisUtterance(t);
      audio.lang = vozes[idioma];
      audio.rate = 0.85;
      audio.onerror = (e) => {
        if (!["canceled", "interrupted"].includes(e.error))
          avisar("Áudio indisponível. Continue pela leitura.");
      };
      speechSynthesis.cancel();
      speechSynthesis.speak(audio);
    } catch {
      avisar("Áudio indisponível. Continue pela leitura.");
    }
  }
  const repeticao = !revisao && !!original[id(indice)];
  async function concluir(lembrado: boolean) {
    const atual = rodada.current;
    const k = id(indice);
    function gravar() {
      const dados = lerAgenda(localStorage.getItem(chave));
      if (
        ["", "nivel", "vez"].some(
          (prefixo) => dados[prefixo + k] !== original[prefixo + k],
        )
      ) {
        salvar(dados);
        if (atual === rodada.current)
          avisar(
            "A agenda mudou em outra janela. Mantive a alteração mais recente.",
          );
        return;
      }
      if (repeticao && lembrado) {
        salvar(dados);
        if (atual === rodada.current) avisar("");
        return;
      }
      const nova = marcar(
        dados,
        k,
        Date.now(),
        lembrado,
        revisao?.nivel ?? 0,
        revisao?.vez ?? null,
      );
      localStorage.setItem(chave, JSON.stringify(nova));
      window.dispatchEvent(new Event("sabia-agenda"));
      if (atual === rodada.current) avisar("");
    }
    try {
      if (navigator.locks) await navigator.locks.request(chave, gravar);
      else gravar();
    } catch {
      if (atual === rodada.current)
        avisar("O navegador não permitiu salvar a revisão.");
    }
    if (atual === rodada.current) {
      atualizar(Date.now());
      ir(4);
    }
  }
  return (
    <>
      <button
        className="rounded-full bg-amarelo text-verde font-bold py-4 px-7 hover:brightness-110"
        onClick={() => {
          iniciar(-1);
          try {
            salvar(lerAgenda(localStorage.getItem(chave)));
          } catch {
            salvar({});
          }
          dialog.current?.showModal();
        }}
      >
        Ensaiar com a Pia
      </button>
      {proxima && (
        <p className="mt-2 text-sm font-semibold">
          {fila.length === 1
            ? "Uma revisão pronta"
            : fila.length + " revisões prontas"}
        </p>
      )}
      <dialog
        aria-label="Ensaio com a Pia"
        ref={dialog}
        onClose={() => iniciar(-1)}
        className="m-auto w-[min(94vw,460px)] max-h-[94dvh] overflow-auto p-5 sm:p-7 bg-creme text-verde rounded-3xl backdrop:bg-black/65"
      >
        <div className="flex justify-between items-center">
          <strong className="text-sm tracking-widest">SABIÁ / ENSAIO</strong>
          <button
            aria-label="Fechar"
            className="p-2"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {!cena ? (
          <div className="space-y-3">
            <h2 ref={titulo} tabIndex={-1} className="fonte-marca text-3xl">
              O que você quer resolver?
            </h2>
            <Pia
              fala={
                proxima
                  ? "Vamos testar sua memória em outro lugar? Desta vez, você responde sem alternativas."
                  : "Eu sou a Pia. Vamos treinar uma situação em dois lugares diferentes?"
              }
              dica={
                proxima
                  ? "A revisão mais antiga vem primeiro. Se precisar, peça uma dica durante a cena."
                  : "Escolha um idioma e uma cena. Na segunda rodada, tente sem olhar a resposta."
              }
            />
            {proxima && (
              <button
                className={acao}
                onClick={() => iniciar(proxima.i, true, proxima.l)}
              >
                Revisar agora · {idiomas[proxima.l]} · {cenas[proxima.i].titulo}
              </button>
            )}
            <div className="flex gap-1">
              {idiomas.map((nome, i) => (
                <button
                  key={nome}
                  aria-pressed={idioma === i}
                  className={
                    "rounded-full flex-1 py-2 text-sm " +
                    (idioma === i ? "bg-verde text-white" : "bg-white")
                  }
                  onClick={() => trocar(i)}
                >
                  {nome}
                </button>
              ))}
            </div>
            {cenas.map((c, i) => (
              <button
                key={i}
                className={opcao}
                onClick={() => iniciar(i, agenda[id(i)] <= agora)}
              >
                <strong>{c.titulo} →</strong>
                <span className="block text-sm">{c.meta}</span>
                {agenda[id(i)] > 0 && (
                  <small className="font-semibold">
                    {agenda[id(i)] <= agora
                      ? "Hora de revisar"
                      : "Revisão em " +
                        new Date(agenda[id(i)]).toLocaleString("pt-BR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                  </small>
                )}
              </button>
            ))}
            <p className="text-xs">
              Este navegador guarda horários, etapas e próximas cenas de
              revisão. As respostas e gravações do ensaio não são salvas.
            </p>
            <button
              className="underline text-xs py-2"
              onClick={() => {
                try {
                  localStorage.removeItem(chave);
                  salvar({});
                  avisar("Revisões apagadas.");
                } catch {
                  avisar("Não foi possível apagar.");
                }
              }}
            >
              Limpar revisões
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-1.5 bg-verde/15 rounded-full">
              <div
                className="h-full rounded-full bg-ruivo"
                style={{
                  width:
                    (revisao
                      ? Math.round(((fase - 1) * 100) / 3)
                      : (fase + 1) * 20) + "%",
                }}
              />
            </div>
            <h2 ref={titulo} tabIndex={-1} className="fonte-marca text-3xl">
              <span className="sr-only">
                {
                  [
                    "Escolha a resposta",
                    "Resposta correta",
                    "Sua vez",
                    "Compare sua resposta",
                    "Fim",
                  ][fase]
                }
                .{" "}
              </span>
              {erro && fase === 0 && (
                <span className="sr-only">{cena.erro} </span>
              )}
              {extra && fase !== 4 && (
                <span className="block text-sm font-semibold">
                  Mais uma fala
                </span>
              )}
              {fase === 4
                ? "Ensaio concluído"
                : fase < 2
                  ? cena.titulo
                  : (desafio?.local ?? cena.depois)}
            </h2>
            {fase !== 4 && (
              <>
                <p>{replica?.meta ?? desafio?.meta ?? cena.meta}.</p>
                <button
                  className={
                    acao + " flex justify-between items-center gap-3 text-left"
                  }
                  onClick={() => ouvir(pergunta)}
                >
                  <span className="sr-only">Ouvir </span>
                  <span lang={vozes[idioma]}>{pergunta}</span>
                  <Volume2 className="shrink-0" aria-hidden />
                </button>
              </>
            )}
            <Pia
              key={fase + String(erro)}
              feliz={fase === 1 || fase === 4}
              fala={
                fase === 4
                  ? aviso
                    ? "Você concluiu o ensaio."
                    : proxima
                      ? "Você concluiu esta cena. Vamos para a próxima revisão?"
                      : "Você concluiu o ensaio. Na próxima vez, vou mudar a situação."
                  : fase === 3
                    ? (replica?.conferir ?? conferir[indice][variacao]) +
                      (voz
                        ? " Ouça suas tentativas e veja se a ideia ficou clara."
                        : "")
                    : fase === 2
                      ? extra
                        ? "Imagine que a pessoa respondeu assim. Como você continuaria?"
                        : "Mudou o lugar. Escreva ou grave o que você diria agora."
                      : fase === 1
                        ? "Isso! Agora tente em outra situação, sem alternativas."
                        : erro
                          ? cena.erro
                          : "Qual resposta resolve a situação?"
              }
              inicio={fase === 2 ? inicio : undefined}
              idiomaDica={fase === 2 ? vozes[idioma] : undefined}
              dica={
                fase === 4
                  ? "Tente lembrar como começou sua resposta. Você conseguiria dizer de outra maneira?"
                  : fase >= 2
                    ? pista
                    : cena.pista
              }
            />
            {fase === 0 &&
              (indice % 2 ? [2, 1] : [1, 2]).map((i) => (
                <button
                  key={i}
                  lang={vozes[idioma]}
                  className={opcao}
                  onClick={() => (i === 1 ? errar(true) : ir(1))}
                >
                  {texto[i]}
                </button>
              ))}
            {fase === 1 && (
              <>
                <button className={opcao} onClick={() => ouvir(texto[2])}>
                  <span className="sr-only">Ouvir </span>
                  <span lang={vozes[idioma]}>{texto[2]}</span>{" "}
                  <span aria-hidden>🔊</span>
                </button>
                <button className={acao} onClick={() => ir(2)}>
                  Mudar de cena →
                </button>
              </>
            )}
            {fase === 2 && (
              <div className="flex gap-2 rounded-2xl bg-verde/10 p-1">
                {["Escrever", "Falar"].map((nome, i) => (
                  <button
                    key={nome}
                    aria-pressed={voz === Boolean(i)}
                    className={
                      "flex-1 py-2 rounded-xl font-semibold " +
                      (voz === Boolean(i)
                        ? "bg-verde text-white"
                        : "text-verde")
                    }
                    onClick={() => usarVoz(Boolean(i))}
                  >
                    {nome}
                  </button>
                ))}
              </div>
            )}
            {voz && (fase === 2 || fase === 3) && (
              <Voz
                key={String(extra)}
                comparar={() => ir(3)}
                comparando={fase === 3}
                sair={() => ir(2)}
              />
            )}
            {fase === 2 && !voz && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (frase.trim()) ir(3);
                }}
              >
                <input
                  className={opcao + " mb-3"}
                  maxLength={220}
                  autoComplete="off"
                  aria-label="Sua resposta"
                  placeholder="Escreva sua resposta…"
                  value={frase}
                  onChange={(e) => escrever(e.target.value)}
                />
                <button
                  disabled={!frase.trim()}
                  className={acao + " disabled:opacity-50"}
                >
                  Comparar com um exemplo
                </button>
              </form>
            )}
            {fase === 3 && (
              <>
                {!voz && (
                  <p className="break-words">
                    Você escreveu <b lang={vozes[idioma]}>{frase}</b>
                  </p>
                )}
                <button className={opcao} onClick={() => ouvir(exemplo)}>
                  Exemplo · <span lang={vozes[idioma]}>{exemplo}</span>{" "}
                  <span aria-hidden>🔊</span>
                </button>
                {!voz && (
                  <button
                    className="underline p-2 text-sm"
                    onClick={() => {
                      window.speechSynthesis?.cancel();
                      ir(2);
                    }}
                  >
                    Editar minha resposta
                  </button>
                )}
                {!extra && (
                  <button
                    className={opcao + " font-semibold"}
                    onClick={() => {
                      window.speechSynthesis?.cancel();
                      escrever("");
                      avisar("");
                      continuar(true);
                      ir(2);
                    }}
                  >
                    Continuar a conversa →
                    <span className="block text-sm font-normal">
                      Uma fala extra opcional
                      {voz ? ". O áudio das tentativas será apagado." : "."}
                    </span>
                  </button>
                )}
                <p>
                  {extra
                    ? "Você conseguiu resolver a situação até o fim?"
                    : "Você conseguiu transmitir a ideia?"}
                </p>
                <button className={acao} onClick={() => concluir(true)}>
                  {repeticao
                    ? "Sim · manter a revisão marcada"
                    : "Sim · revisar em " +
                      (intervalo === 1 ? "24 h" : intervalo + " dias")}
                </button>
                <button className={opcao} onClick={() => concluir(false)}>
                  Ainda não · revisar em 10 min
                </button>
              </>
            )}
            {fase === 4 && (
              <>
                {proxima && (
                  <button
                    className={acao}
                    onClick={() => iniciar(proxima.i, true, proxima.l)}
                  >
                    Próxima revisão · {idiomas[proxima.l]} ·{" "}
                    {cenas[proxima.i].titulo}
                  </button>
                )}
                {!aviso && agenda[id(indice)] > 0 && (
                  <p className="bg-white p-4 rounded-2xl">
                    Próxima prática desta cena em{" "}
                    {new Date(agenda[id(indice)]).toLocaleString("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                    . Volte neste navegador.
                  </p>
                )}
                <button className={acao} onClick={() => iniciar(indice)}>
                  Recomeçar com alternativas
                </button>
              </>
            )}
            <button
              className="underline text-sm p-2"
              onClick={() => iniciar(-1)}
            >
              Todas as cenas
            </button>
          </div>
        )}
        <p role="status">{aviso}</p>
      </dialog>
    </>
  );
}
