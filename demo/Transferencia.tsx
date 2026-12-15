import { useRef, useState } from "react";
import { Download, ArrowLeftRight } from "lucide-react";
import { cenas, idiomas } from "../src/components/sabia/cenas";
import {
  lerAgenda,
  pendentes,
  type Agenda,
} from "../src/components/sabia/retorno";
import { combinar, exportar, importar, limite } from "./agenda";
const chave = "sabia:ensaio:1";
export function Transferencia({
  agenda,
  atualizar,
}: {
  agenda: Agenda;
  atualizar: (a: Agenda) => void;
}) {
  const [recebida, ler] = useState<Agenda>({});
  const [status, avisar] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const versao = useRef(0);
  const { novas } = combinar(agenda, recebida);
  const mantidas =
    pendentes(recebida, Number.MAX_SAFE_INTEGER).length - novas.length;
  function baixar() {
    try {
      const url = URL.createObjectURL(
        new Blob([exportar(agenda)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.download = "Sabia-Agenda.json";
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      avisar("Confira o arquivo Sabia-Agenda.json nos downloads.");
    } catch {
      avisar("O navegador não conseguiu gerar a cópia.");
    }
  }
  async function arquivo(f: File) {
    const id = ++versao.current;
    ler({});
    avisar("Conferindo arquivo…");
    try {
      if (f.size > limite) throw Error();
      const dados = importar(await f.text());
      if (id !== versao.current) return;
      ler(dados);
      avisar("Confira a prévia antes de adicionar.");
    } catch {
      if (id === versao.current)
        avisar(
          "Arquivo inválido. Escolha uma cópia da agenda do Sabiá. Nada foi alterado.",
        );
    }
  }
  function salvar() {
    try {
      const anterior = localStorage.getItem(chave);
      const atual = lerAgenda(anterior);
      if (
        anterior !== null &&
        !Object.keys(atual).length &&
        anterior !== "{}"
      ) {
        avisar("Não consegui ler a agenda atual. Nada foi alterado.");
        return;
      }
      const combinado = combinar(atual, recebida);
      if (
        combinado.novas.map((x) => x.k).join() !== novas.map((x) => x.k).join()
      ) {
        atualizar(atual);
        avisar("A agenda mudou em outra aba. Confira a prévia novamente.");
        return;
      }
      localStorage.setItem(chave, JSON.stringify(combinado.agenda));
      atualizar(combinado.agenda);
      window.dispatchEvent(new Event("sabia-agenda"));
      ler({});
      avisar("Agenda atualizada. As revisões anteriores foram mantidas.");
    } catch {
      avisar(
        "Não foi possível salvar. Verifique o armazenamento do navegador.",
      );
    }
  }
  return (
    <div className="text-center mt-6">
      <button
        className="inline-flex items-center gap-2 py-3 px-4 font-semibold text-sm underline"
        onClick={() => dialog.current?.showModal()}
      >
        <ArrowLeftRight size={17} />
        Transferir agenda
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="titulo-agenda"
        className="m-auto w-[min(94vw,460px)] max-h-[92dvh] text-left bg-creme text-verde p-5 rounded-3xl backdrop:bg-black/60 space-y-4"
        onClose={() => {
          versao.current++;
          ler({});
          avisar("");
        }}
      >
        <h2 id="titulo-agenda" className="fonte-marca text-3xl">
          Transferir agenda
        </h2>
        <p>
          Baixe sua agenda e abra o arquivo no outro aparelho. A cópia contém
          idiomas, cenas, datas e etapas. Não inclui respostas nem áudio.
        </p>
        {Object.keys(agenda).length > 0 && (
          <button
            className="rounded-xl bg-verde text-creme w-full py-3 font-semibold flex justify-center gap-2"
            onClick={baixar}
          >
            <Download size={20} />
            Baixar cópia
          </button>
        )}
        <label className="block text-sm font-semibold">
          Abrir cópia neste aparelho
          <input
            type="file"
            accept=".json,application/json"
            className="block w-full text-sm mt-2 file:bg-amarelo file:px-3 file:py-2 file:rounded-xl file:text-verde file:mr-2"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void arquivo(f);
            }}
          />
        </label>
        <p className="text-sm">
          Se a mesma cena já existir nesse idioma, o horário e a etapa deste
          aparelho serão mantidos. Não há sincronização automática.
        </p>
        <p role="status" className="font-semibold text-sm">
          {status}
        </p>
        {mantidas > 0 && (
          <p className="text-sm">Já presentes neste aparelho · {mantidas}</p>
        )}
        {!!novas.length && (
          <>
            <ul className="text-sm">
              {novas.map(({ i, l, k }) => (
                <li className="border-t border-verde/20 py-2" key={k}>
                  <strong>
                    {cenas[i].titulo} · {idiomas[l]}
                  </strong>
                  <br />
                  {new Date(recebida[k]).toLocaleString("pt-BR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </li>
              ))}
            </ul>
            <button
              className="bg-verde text-creme rounded-xl font-semibold w-full py-3"
              onClick={salvar}
            >
              Adicionar {novas.length}{" "}
              {novas.length === 1 ? "revisão" : "revisões"}
            </button>
          </>
        )}
        <button
          className="w-full underline py-2"
          onClick={() => dialog.current?.close()}
        >
          Fechar
        </button>
      </dialog>
    </div>
  );
}
