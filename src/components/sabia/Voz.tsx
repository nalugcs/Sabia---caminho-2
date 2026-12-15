"use client";

import { Mic, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Estado = "pronto" | "permissao" | "gravando" | "finalizando";
const limite = 20;

export function Voz({
  comparar,
  comparando,
  sair,
}: {
  comparar: () => void;
  comparando: boolean;
  sair: () => void;
}) {
  const [estado, definir] = useState<Estado>("pronto");
  const [erro, avisar] = useState("");
  const [url, exibir] = useState("");
  const [segunda, guardar] = useState("");
  const [repetindo, repetir] = useState(false);
  const painel = useRef<HTMLDivElement>(null);
  const [tempo, contar] = useState(0);
  const ativo = useRef<MediaRecorder | null>(null);
  const versao = useRef(0);
  const relogio = useRef<number | undefined>(undefined);
  const fim = useRef<number | undefined>(undefined);

  function liberar() {
    clearInterval(relogio.current);
    clearTimeout(fim.current);
    const atual = ativo.current;
    ativo.current = null;
    if (atual && atual.state !== "inactive") atual.stop();
    atual?.stream.getTracks().forEach((t) => t.stop());
  }

  useEffect(() => {
    const descartar = () => {
      versao.current++;
      liberar();
      definir("pronto");
      exibir("");
      guardar("");
      repetir(false);
    };
    const ocultou = () => {
      if (document.hidden) {
        versao.current++;
        liberar();
        definir("pronto");
        painel.current?.querySelectorAll("audio").forEach((a) => a.pause());
      }
    };
    document.addEventListener("visibilitychange", ocultou);
    window.addEventListener("pagehide", descartar);
    return () => {
      document.removeEventListener("visibilitychange", ocultou);
      window.removeEventListener("pagehide", descartar);
      versao.current++;
      liberar();
    };
  }, []);

  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  useEffect(
    () => () => {
      if (segunda) URL.revokeObjectURL(segunda);
    },
    [segunda],
  );
  function parar() {
    definir("finalizando");
    liberar();
  }

  async function iniciar() {
    avisar("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      avisar(
        "Este navegador não oferece gravação aqui. Você pode responder por escrito.",
      );
      return;
    }
    painel.current?.querySelectorAll("audio").forEach((a) => a.pause());
    const pedido = ++versao.current;
    window.speechSynthesis?.cancel();
    definir("permissao");
    let fluxo: MediaStream | undefined;
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
      if (pedido !== versao.current || document.hidden) {
        fluxo.getTracks().forEach((t) => t.stop());
        if (pedido === versao.current) definir("pronto");
        return;
      }
      const gravador = new MediaRecorder(fluxo);
      ativo.current = gravador;
      const partes: Blob[] = [];
      gravador.ondataavailable = (e) => {
        if (e.data.size) partes.push(e.data);
      };
      gravador.onerror = () => {
        if (pedido !== versao.current) return;
        versao.current++;
        liberar();
        avisar("A gravação foi interrompida. Tente outra vez ou escreva.");
        definir("pronto");
      };
      gravador.onstop = () => {
        if (pedido !== versao.current) return;
        liberar();
        definir("pronto");
        if (!partes.length) {
          avisar("O áudio ficou vazio. Tente novamente.");
          return;
        }
        const mostrar = repetindo ? guardar : exibir;
        mostrar(
          URL.createObjectURL(
            new Blob(partes, { type: gravador.mimeType || partes[0].type }),
          ),
        );
      };
      gravador.start();
      contar(0);
      definir("gravando");
      const inicio = Date.now();
      relogio.current = window.setInterval(
        () =>
          contar(Math.min(limite, Math.floor((Date.now() - inicio) / 1000))),
        250,
      );
      fim.current = window.setTimeout(parar, limite * 1000);
    } catch {
      fluxo?.getTracks().forEach((t) => t.stop());
      if (pedido !== versao.current) return;
      liberar();
      definir("pronto");
      avisar(
        "Não consegui usar o microfone. Confira a permissão ou responda por escrito.",
      );
    }
  }

  return (
    <div
      ref={painel}
      className="bg-white rounded-2xl p-4 space-y-3 text-left text-sm"
    >
      <p>
        Até 20 segundos por tentativa. Sua voz fica na memória deste dispositivo
        e é apagada ao sair da cena. A comparação é feita por você.
      </p>
      {url &&
        estado === "pronto" &&
        [url, segunda].map(
          (src, i) =>
            src && (
              <div key={src}>
                <strong>
                  {i ? "Depois do exemplo" : "Primeira tentativa"}
                </strong>
                <audio
                  className="w-full"
                  aria-label={i ? "Segunda tentativa" : "Primeira tentativa"}
                  controls
                  src={src}
                  onPlay={(e) => {
                    window.speechSynthesis?.cancel();
                    painel.current?.querySelectorAll("audio").forEach((a) => {
                      if (a !== e.currentTarget) a.pause();
                    });
                  }}
                  onError={() =>
                    avisar("O navegador não pôde reproduzir este áudio.")
                  }
                />
              </div>
            ),
        )}
      {url && (!repetindo || segunda) ? (
        <>
          {comparando && !segunda && (
            <button
              className="font-semibold underline py-2"
              onClick={() => {
                window.speechSynthesis?.cancel();
                painel.current?.querySelector("audio")?.pause();
                repetir(true);
                avisar("");
                sair();
              }}
            >
              Tentar de novo sem apagar a primeira fala
            </button>
          )}
          {segunda && (
            <button
              className="font-semibold underline py-2"
              onClick={() => {
                guardar("");
                repetir(false);
                avisar("");
                comparar();
              }}
            >
              Descartar só a segunda tentativa
            </button>
          )}
          <button
            className="flex items-center gap-2 underline p-1"
            onClick={() => {
              guardar("");
              repetir(false);
              exibir("");
              avisar("");
              sair();
            }}
          >
            <Trash2 size={16} />
            {segunda ? "Apagar as duas gravações" : "Apagar gravação"}
          </button>
          {!comparando && (
            <button
              className="w-full bg-verde text-white rounded-xl p-3 font-semibold"
              onClick={comparar}
            >
              Comparar com um exemplo
            </button>
          )}
        </>
      ) : (
        <>
          {repetindo && estado === "pronto" && (
            <button
              className="underline py-2"
              onClick={() => {
                repetir(false);
                avisar("");
                comparar();
              }}
            >
              Voltar à primeira tentativa
            </button>
          )}
          <button
            className="flex justify-center items-center gap-2 w-full bg-verde text-white rounded-xl p-3 font-semibold"
            onClick={estado === "gravando" ? parar : iniciar}
            disabled={estado !== "gravando" && estado !== "pronto"}
          >
            {estado === "gravando" ? (
              <>
                <Square size={16} />
                Parar · {tempo} s
              </>
            ) : estado === "permissao" ? (
              "Aguardando permissão…"
            ) : estado === "finalizando" ? (
              "Preparando áudio…"
            ) : (
              <>
                <Mic size={18} />
                {repetindo
                  ? "Gravar segunda tentativa"
                  : "Gravar minha resposta"}
              </>
            )}
          </button>
        </>
      )}
      {erro && <p role="alert">{erro}</p>}
    </div>
  );
}
