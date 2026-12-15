import { useRef, useState, useLayoutEffect } from "react";
import { X } from "lucide-react";
import { Pia } from "../src/components/sabia/Pia";
import { Voz } from "../src/components/sabia/Voz";
import { idiomas, vozes, cenas } from "../src/components/sabia/cenas";
import { series, ordem } from "./desafios";
const botao =
  "block w-full py-3 px-4 rounded-2xl bg-verde text-creme font-semibold disabled:opacity-50";
const secundario =
  "block w-full py-3 px-4 rounded-2xl bg-white text-verde font-semibold";
export function Desafio({
  praticar,
}: {
  praticar: (i: number, l: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [serie, selecionarSerie] = useState(0),
    [idioma, selecionarIdioma] = useState(0),
    [passo, definirPasso] = useState(-1);
  const [comparar, mostrarComparacao] = useState(false),
    [fala, usarVoz] = useState(false),
    [texto, escrever] = useState("");
  const [itens, registrar] = useState<(boolean | null)[]>([]);
  const indices = ordem(serie);
  const atual = series[serie][indices[passo]];
  const par = atual?.falas[idioma];
  const letra = "ABC"[serie];
  useLayoutEffect(() => {
    if (!dialog.current?.open) return;
    dialog.current.scrollTop = 0;
    titulo.current?.focus({ preventScroll: true });
  }, [passo, comparar]);
  function avancar(ok: boolean | null) {
    registrar([...itens, ok]);
    escrever("");
    mostrarComparacao(false);
    definirPasso(passo + 1);
  }
  function sair() {
    definirPasso(-1);
    escrever("");
    mostrarComparacao(false);
    usarVoz(false);
    registrar([]);
  }
  return (
    <section className="max-w-3xl mx-auto mt-7 rounded-3xl bg-[#ffdf93] p-5 sm:p-7 text-left">
      <h2 className="fonte-marca text-3xl">E sem pistas?</h2>
      <p className="mt-2 mb-4">
        Encare três situações diferentes das do ensaio. A Pia espera sua
        tentativa antes de mostrar um exemplo.
      </p>
      <button
        className={botao + " sm:w-auto"}
        onClick={() => dialog.current?.showModal()}
      >
        Abrir desafio
      </button>
      <dialog
        ref={dialog}
        onClose={sair}
        aria-labelledby="titulo-desafio"
        className="m-auto w-[min(94vw,470px)] max-h-[92dvh] p-5 rounded-3xl text-verde bg-creme space-y-4 backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between">
          <strong className="text-sm">
            {passo < 0
              ? "SABIÁ · DESAFIO"
              : idiomas[idioma] +
                " · Série " +
                letra +
                (atual ? " · " + (passo + 1) + " de 3" : "")}
          </strong>
          <button
            className="p-2"
            aria-label="Fechar desafio"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <h2
          id="titulo-desafio"
          ref={titulo}
          tabIndex={-1}
          className="fonte-marca text-3xl"
        >
          {passo < 0
            ? "Escolha uma série"
            : atual
              ? comparar
                ? "Compare sua resposta"
                : atual.local
              : "Sua autoavaliação"}
        </h2>
        {passo < 0 ? (
          <>
            <p>
              Escolha uma série que ainda não fez. Você pode escrever ou gravar.
              A comparação é sua. O resultado desaparece ao fechar e não muda a
              agenda.
            </p>
            <label className="block">
              Idioma
              <select
                className="block bg-white rounded-xl w-full p-3 mt-1"
                value={idioma}
                onChange={(e) => selecionarIdioma(Number(e.target.value))}
              >
                {idiomas.map((n, i) => (
                  <option value={i} key={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-1">
              {series.map((_, i) => (
                <button
                  key={i}
                  className={serie === i ? botao : secundario}
                  aria-pressed={serie === i}
                  onClick={() => selecionarSerie(i)}
                >
                  Série {"ABC"[i]}
                </button>
              ))}
            </div>
            <button className={botao} onClick={() => definirPasso(0)}>
              Começar sem pistas
            </button>
          </>
        ) : atual ? (
          <>
            <p>{atual.objetivo}</p>
            <blockquote
              lang={vozes[idioma]}
              className="bg-verde text-creme p-4 rounded-2xl text-lg"
            >
              {par[0]}
            </blockquote>
            {!comparar && (
              <div className="flex gap-1">
                {["Escrever", "Falar"].map((nome, i) => (
                  <button
                    key={nome}
                    aria-pressed={fala === Boolean(i)}
                    className={fala === Boolean(i) ? botao : secundario}
                    onClick={() => usarVoz(Boolean(i))}
                  >
                    {nome}
                  </button>
                ))}
              </div>
            )}
            {fala ? (
              <Voz
                key={passo}
                comparar={() => mostrarComparacao(true)}
                comparando={comparar}
                sair={() => mostrarComparacao(false)}
              />
            ) : comparar ? (
              <p className="break-words">
                Sua tentativa · <strong lang={vozes[idioma]}>{texto}</strong>
              </p>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (texto.trim()) mostrarComparacao(true);
                }}
              >
                <textarea
                  className="block w-full bg-white p-3 rounded-xl"
                  placeholder="O que você diria?"
                  aria-label="Resposta ao desafio"
                  maxLength={220}
                  value={texto}
                  onChange={(e) => escrever(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button className={botao} disabled={!texto.trim()}>
                  Comparar com um exemplo
                </button>
              </form>
            )}
            {!comparar && (
              <button
                className="w-full py-2 underline text-sm"
                onClick={() => avancar(null)}
              >
                Travei · pular esta situação
              </button>
            )}
            {comparar && (
              <>
                <p className="p-3 rounded-xl bg-white">
                  Uma possibilidade
                  <br />
                  <strong lang={vozes[idioma]}>{par[1]}</strong>
                </p>
                <Pia
                  fala={atual.criterio}
                  dica="Compare o que a pessoa entenderia. Você pode usar palavras diferentes do exemplo."
                />
                <button className={botao} onClick={() => avancar(true)}>
                  Consegui transmitir a ideia
                </button>
                <button className={secundario} onClick={() => avancar(false)}>
                  Quero praticar mais
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <Pia
              feliz={itens.every(Boolean)}
              fala={
                itens.every(Boolean)
                  ? "Você disse que conseguiu nas três situações. Tente outra série em outro dia."
                  : "Escolha abaixo o que quer praticar de novo."
              }
              dica="Tente dizer a mesma coisa com outras palavras durante o ensaio."
            />
            {itens.map((ok, j) => {
              const i = indices[j];
              return (
                <div key={j} className="border-t border-verde/20 pt-3">
                  <strong>{series[serie][i].local}</strong>
                  <p>
                    {ok === null
                      ? "Pulei esta situação"
                      : ok
                        ? "Consegui transmitir a ideia"
                        : "Quero praticar mais"}
                  </p>
                  {!ok && (
                    <button
                      className="underline font-semibold py-2"
                      onClick={() => {
                        dialog.current?.close();
                        praticar(i, idioma);
                      }}
                    >
                      Ensaiar · {cenas[i].titulo}
                    </button>
                  )}
                </div>
              );
            })}
            <button className={botao} onClick={() => dialog.current?.close()}>
              Concluir desafio
            </button>
          </>
        )}
      </dialog>
    </section>
  );
}
