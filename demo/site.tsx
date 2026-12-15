import { roteiro, habilidades } from "./roteiro";
import { Desafio } from "./Desafio";
import { Transferencia } from "./Transferencia";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import { Ensaio, type AbrirCena } from "../src/components/sabia/Ensaio";
import { Pia } from "../src/components/sabia/Pia";
import { cenas, idiomas } from "../src/components/sabia/cenas";
import { lerAgenda, type Agenda } from "../src/components/sabia/retorno";
import { CircleHelp, Download, CheckCircle2, CalendarDays } from "lucide-react";

const tcc = process.env.SABIA_TCC === "1";
function Site() {
  const [agenda, setAgenda] = useState<Agenda>({});
  const [hora, relogio] = useState(0);
  const [offline, pronto] = useState(false);
  const atalho = useRef<AbrirCena>(null);
  const [escolha, trocar] = useState<number | null>(null);
  const ajuda = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const ler = () => {
      relogio(Date.now());
      try {
        setAgenda(lerAgenda(localStorage.getItem("sabia:ensaio:1")));
      } catch {}
    };
    ler();
    window.addEventListener("storage", ler);
    window.addEventListener("sabia-agenda", ler);
    document.addEventListener("close", ler, true);
    const timer = setInterval(ler, 15000);
    async function preparar() {
      if (!("serviceWorker" in navigator)) return;
      try {
        await navigator.serviceWorker.register(
          tcc ? "/sabia-sw.js" : "./sw.js",
          {
            updateViaCache: "none",
          },
        );
        await navigator.serviceWorker.ready;
        const cache = (await caches.keys()).find((k) =>
          k.startsWith(
            tcc
              ? "sabia-ensaio-v1-"
              : "sabia-livre-v1-" +
                  encodeURIComponent(new URL("./", location.href).pathname) +
                  "-",
          ),
        );
        if (
          cache &&
          (await caches.match(
            new URL(tcc ? "/ensaio.html" : "./", location.href),
            {
              cacheName: cache,
            },
          ))
        )
          pronto(true);
      } catch {}
    }
    void preparar();
    return () => {
      clearInterval(timer);
      document.removeEventListener("close", ler, true);
      window.removeEventListener("storage", ler);
      window.removeEventListener("sabia-agenda", ler);
    };
  }, []);
  const { lista, idioma, feitas, abertas, pronta, fala } = roteiro(
    agenda,
    hora,
    escolha,
  );
  const atual = lista[0];
  return (
    <div className="min-h-dvh bg-creme text-verde">
      <header className="max-w-6xl mx-auto flex items-center justify-between px-5 py-4">
        <strong className="fonte-marca text-3xl">Sabiá</strong>
        <button
          className="flex gap-2 items-center text-sm font-semibold py-2"
          onClick={() => ajuda.current?.showModal()}
        >
          <CircleHelp size={18} />
          Ajuda e privacidade
        </button>
      </header>
      {tcc && (
        <div className="text-center px-4 pb-4 text-sm">
          <p>A prática livre não conta para as dez lições da pesquisa.</p>
          <a className="inline-block font-semibold underline py-2" href="/">
            Tentar abrir o Sabiá online · Voltar à pesquisa
          </a>
        </div>
      )}
      <main className="max-w-6xl mx-auto px-3 pb-8">
        <section className="bg-verde text-creme rounded-[32px] px-5 py-7 md:px-12 md:py-14 grid md:grid-cols-[1.2fr_1fr] items-center gap-3 text-center md:text-left">
          <div>
            <p className="text-sm font-semibold text-amarelo">
              Inglês · Espanhol · Francês
            </p>
            <h1 className="fonte-marca text-[clamp(2.15rem,5.5vw,4.6rem)] leading-[1.04] tracking-tight mt-5">
              {atual ? (
                <>
                  Vamos praticar
                  <br />
                  outra vez?
                </>
              ) : (
                <>
                  Travou?
                  <br />A conversa continua.
                </>
              )}
            </h1>
            <p className="mt-5 max-w-md mx-auto md:mx-0 text-base md:text-lg">
              {atual
                ? "Escolha uma cena ou volte a uma que já praticou. Experimente responder sem olhar a dica."
                : "O pedido veio errado? Perdeu o anúncio do trem? Treine o que dizer, por voz ou por escrito."}
            </p>
          </div>
          <div className="max-w-sm mx-auto w-full text-center">
            <Pia
              destaque
              fala={
                atual
                  ? fala
                  : "Vamos ensaiar juntos? Você escolhe a cena. Se travar, toque em mim."
              }
              dica={
                pronta
                  ? "Toque em Revisar agora. Tente responder antes de pedir uma pista."
                  : abertas.length
                    ? "Escolha a cena “" +
                      cenas[abertas[0]].titulo +
                      "”. Se faltar uma palavra, peça uma dica."
                    : "Toque em Abrir desafio e escolha o idioma que quer testar."
              }
            />
            {atual && (pronta || abertas.length > 0) && (
              <button
                className="block mx-auto font-semibold underline py-3"
                onClick={() =>
                  atalho.current?.(pronta?.i ?? abertas[0], idioma, !!pronta)
                }
              >
                {pronta ? "Revisar agora" : "Começar"} · {idiomas[idioma]} ·{" "}
                {cenas[pronta?.i ?? abertas[0]].titulo}
              </button>
            )}
            <Ensaio atalho={atalho} />
          </div>
        </section>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm py-5">
          <span>Sem cadastro · Sem publicidade</span>
          {offline && (
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 size={16} />
              Disponível offline
            </span>
          )}
        </div>
        <section className="px-2 py-3">
          <div className="flex flex-wrap items-center gap-3 mb-4 justify-between">
            <h2 className="fonte-marca text-2xl">
              {atual ? "Seu percurso" : "Escolha uma cena"}
            </h2>
            <div className="flex gap-1 text-sm">
              {idiomas.map((nome, l) => (
                <button
                  key={nome}
                  onClick={() => trocar(l)}
                  aria-pressed={l === idioma}
                  className={
                    "py-2 px-3 rounded-full " +
                    (l === idioma ? "bg-verde text-creme" : "hover:bg-verde/10")
                  }
                >
                  {nome}
                </button>
              ))}
            </div>
          </div>
          {atual && (
            <p role="status" className="mb-3 text-sm font-semibold">
              {idiomas[idioma]} · {feitas.length} de {cenas.length} cenas
              ensaiadas
            </p>
          )}
          {abertas.length > 0 && (
            <div className="grid sm:grid-cols-3 gap-4">
              {abertas.map((i) => (
                <button
                  key={cenas[i].titulo}
                  className="text-left border-t border-verde/25 py-3 hover:bg-verde/5"
                  onClick={() => atalho.current?.(i, idioma, false)}
                >
                  <span className="block fonte-marca text-2xl">
                    <span className="text-[#984025] mr-2">0{i + 1}</span>
                    {cenas[i].titulo} →
                  </span>
                  <span className="block mt-1 text-sm">{cenas[i].meta}.</span>
                </button>
              ))}
            </div>
          )}
        </section>
        {atual && (
          <section className="max-w-3xl mx-auto">
            <h2 className="fonte-marca text-3xl mb-2 flex gap-3 items-center">
              <CalendarDays />
              Sua agenda
            </h2>
            <ul>
              {lista.map(({ i, l, k }) => (
                <li
                  key={k}
                  className="flex flex-wrap gap-2 justify-between py-4 border-b border-verde/20"
                >
                  <div>
                    <strong>
                      {cenas[i].titulo} · {idiomas[l]}
                    </strong>
                    <span className="block text-sm mt-1">
                      {habilidades[i]} ·{" "}
                      {
                        [
                          "Retomar com apoio",
                          "Praticar de memória",
                          "Manter a prática",
                        ][agenda["nivel" + k] ?? 0]
                      }
                    </span>
                  </div>
                  {agenda[k] <= hora ? (
                    <button
                      className="font-bold underline py-1"
                      onClick={() => atalho.current?.(i, l, true)}
                    >
                      Revisar agora →
                    </button>
                  ) : (
                    <span>
                      {new Date(agenda[k]).toLocaleString("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        <Desafio praticar={(i, l) => atalho.current?.(i, l, false)} />
        <Transferencia
          agenda={agenda}
          atualizar={(a) => {
            setAgenda(a);
            relogio(Date.now());
          }}
        />
      </main>
      <dialog
        className="m-auto w-[min(94vw,470px)] max-h-[92dvh] p-6 rounded-3xl bg-creme text-verde backdrop:bg-black/60 space-y-4"
        aria-labelledby="ajuda"
        ref={ajuda}
      >
        <h2 id="ajuda" className="fonte-marca text-3xl">
          Ajuda e privacidade
        </h2>
        <p>
          Escolha o idioma e uma cena. Compare sua tentativa com o exemplo e
          escolha quando revisar. A fala extra segue um roteiro. Você avalia se
          conseguiu se comunicar.
        </p>
        <h3 className="font-bold flex gap-2">
          <Download size={18} />
          Praticar sem internet
        </h3>
        <p>
          Abra o site com conexão e procure “Disponível offline”. Se o navegador
          oferecer a opção, adicione o Sabiá à tela inicial. Volte pelo mesmo
          endereço. Limpar dados do site remove a cópia offline e a agenda.
        </p>
        <h3 className="font-bold">O que fica no aparelho?</h3>
        <p>
          Guardamos os horários e as etapas de revisão neste navegador. Para
          apagar a agenda dos três idiomas, abra o ensaio e toque em “Limpar
          revisões”.
        </p>
        <p>
          O microfone é opcional. Você pode comparar duas tentativas de até 20
          segundos cada. Elas ficam na memória e são descartadas ao sair da cena
          ou trocar para escrita. O app não envia sua resposta ou gravação. A
          leitura dos exemplos usa o serviço de voz do aparelho e pode exigir
          internet.
        </p>
        <p>
          A hospedagem pode registrar acessos ao site. Evite inserir informações
          pessoais nas respostas.
        </p>
        <details>
          <summary className="font-semibold cursor-pointer py-2">
            Créditos e licenças
          </summary>
          <pre className="text-xs whitespace-pre-wrap break-words" lang="en">
            {
              (
                document.getElementById(
                  "creditos",
                ) as HTMLTemplateElement | null
              )?.content.textContent
            }
          </pre>
        </details>
        <button
          className="bg-verde text-creme py-3 px-5 w-full rounded-xl"
          onClick={() => ajuda.current?.close()}
        >
          Fechar ajuda
        </button>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("app")!).render(<Site />);
