"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Landing } from "@/components/sabia/Landing";
import { Trilha } from "@/components/sabia/Trilha";
import { Licao } from "@/components/sabia/Licao";
import { Resumo } from "@/components/sabia/Resumo";
import { QuestionarioFinal } from "@/components/sabia/QuestionarioFinal";
import { Pesquisadora } from "@/components/sabia/Pesquisadora";
import { chamarAPI, type EstadoSessao, type ResultadoEncerrar } from "@/components/sabia/tipos";
import { toast } from "@/hooks/use-toast";
import { Bird } from "lucide-react";

type Visao =
  | { tipo: "carregando" }
  | { tipo: "landing" }
  | { tipo: "trilha"; focoDialogo?: number }
  | { tipo: "licao"; numero: number; modo: string }
  | { tipo: "resumo"; sessionId: string; numero: number; modo: string; resultado: ResultadoEncerrar }
  | { tipo: "final" }
  | { tipo: "obrigado" }
  | { tipo: "pesquisadora" };

const CHAVE = "sabia_codigo";

function guardarCodigo(code: string | null) {
  try {
    if (code) localStorage.setItem(CHAVE, code);
    else localStorage.removeItem(CHAVE);
  } catch {
    toast({ title: code ? "Guarde seu código. Este navegador não permite salvá-lo." : "Não foi possível limpar o código neste navegador." });
  }
}

export default function Page() {
  const [visao, setVisao] = useState<Visao>({ tipo: "carregando" });
  const [codigo, setCodigo] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoSessao | null>(null);
  const iniciado = useRef(false);

  const [offlinePronto, pronto] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let ativo = true;
    async function preparar() {
      try {
        await navigator.serviceWorker.register("/sabia-sw.js", { updateViaCache: "none" });
        await navigator.serviceWorker.ready;
        const cache = (await caches.keys()).find(k => k.startsWith("sabia-ensaio-v1-"));
        if (cache && await caches.match("/ensaio.html", { cacheName: cache }) && ativo) pronto(true);
      } catch {
        // O ensaio online continua disponível em navegadores sem cache.
      }
    }
    void preparar();
    return () => { ativo = false; };
  }, []);

  // recuperação automática pelo mesmo link
  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    (async () => {
      let salvo: string | null = null;
      try { salvo = localStorage.getItem(CHAVE); } catch { /* navegação privada */ }
      if (!salvo) {
        setVisao({ tipo: "landing" });
        return;
      }
      try {
        const e = await chamarAPI<EstadoSessao>("/api/sessao/recuperar", { code: salvo });
        setCodigo(salvo);
        setEstado(e);
        setVisao({ tipo: "trilha" });
      } catch {
        toast({ title: "Não foi possível retomar a trilha. Seu código continua salvo." });
        setVisao({ tipo: "landing" });
      }
    })();
  }, []);

  const carregarEstado = useCallback(async (code: string): Promise<EstadoSessao> => {
    const e = await chamarAPI<EstadoSessao>("/api/sessao/recuperar", { code });
    setEstado(e);
    return e;
  }, []);

  function onRegistrado(code: string) {
    guardarCodigo(code);
    setCodigo(code);
    carregarEstado(code).then(() => setVisao({ tipo: "trilha", focoDialogo: 1 })).catch(() => {
      toast({ title: "Não foi possível abrir a trilha. Tente novamente com seu código." });
    });
  }

  function onRecuperado(e: EstadoSessao) {
    guardarCodigo(e.participante.code);
    setCodigo(e.participante.code);
    setEstado(e);
    setVisao({ tipo: "trilha" });
  }

  function sair() {
    guardarCodigo(null);
    setCodigo(null);
    setEstado(null);
    setVisao({ tipo: "landing" });
  }

  function voltarTrilha(focoDialogo?: number) {
    if (codigo) {
      carregarEstado(codigo).then(() => setVisao({ tipo: "trilha", focoDialogo })).catch(() => {
        toast({ title: "Não foi possível atualizar a trilha.", description: "Confira sua conexão e tente voltar novamente.", variant: "destructive" });
      });
    } else {
      setVisao({ tipo: "landing" });
    }
  }

  if (visao.tipo === "carregando") {
    return (
      <div className="min-h-screen bg-creme flex flex-col items-center justify-center gap-4">
        <img src="/marca/sabia-simbolo-color.svg" alt="Sabiá" className="w-16 h-16" width={64} height={64} />
        <div className="animate-pulse text-sm text-tinta/60">abrindo o Sabiá...</div>
      </div>
    );
  }

  if (visao.tipo === "landing") {
    return (
      <Landing
        offlinePronto={offlinePronto}
        onRegistrado={onRegistrado}
        onRecuperado={onRecuperado}
        onPesquisadora={() => setVisao({ tipo: "pesquisadora" })}
      />
    );
  }

  if (visao.tipo === "pesquisadora") {
    return <Pesquisadora onVoltar={() => setVisao({ tipo: "landing" })} />;
  }

  if (!codigo || !estado) {
    return (
      <div className="min-h-screen bg-creme flex items-center justify-center">
        <Button onClick={() => setVisao({ tipo: "landing" })}>Voltar ao início</Button>
      </div>
    );
  }

  if (visao.tipo === "trilha") {
    return (
      <Trilha
        estado={estado}
        codigo={codigo}
        focoDialogo={visao.focoDialogo}
        onAbrirLicao={(numero, modo) => setVisao({ tipo: "licao", numero, modo })}
        onVerQuestionarioFinal={() => setVisao({ tipo: "final" })}
        onSair={sair}
        onAvancou={() => voltarTrilha()}
      />
    );
  }

  if (visao.tipo === "licao") {
    return (
      <Licao
        key={`${visao.numero}-${visao.modo}`}
        codigo={codigo}
        lessonNumber={visao.numero}
        mode={visao.modo}
        onVoltar={() => voltarTrilha()}
        onEncerrada={(resultado, sessionId, modo) =>
          setVisao({
            tipo: "resumo",
            sessionId,
            numero: visao.numero,
            modo,
            resultado,
          })
        }
      />
    );
  }

  if (visao.tipo === "resumo") {
    return (
      <Resumo
        codigo={codigo}
        sessionId={visao.sessionId}
        lessonNumber={visao.numero}
        mode={visao.modo}
        resultado={visao.resultado}
        onPraticarOutroModo={() => voltarTrilha(visao.numero)}
        onRepetirAtividade={() => setVisao({ tipo: "licao", numero: visao.numero, modo: visao.modo })}
        onAvancarLicao={() => voltarTrilha(visao.resultado.acoes.proximaLicao ?? undefined)}
        onVoltarTrilha={() => voltarTrilha()}
      />
    );
  }

  if (visao.tipo === "final") {
    return (
      <QuestionarioFinal
        codigo={codigo}
        onVoltar={() => voltarTrilha()}
        onConcluido={() => {
          setVisao({ tipo: "obrigado" });
        }}
      />
    );
  }

  // obrigado
  return (
    <div className="min-h-screen bg-verde text-creme flex flex-col items-center justify-center px-6 text-center">
      <img src="/marca/sabia-simbolo-negative.svg" alt="Sabiá" className="w-20 h-20 mb-6" width={80} height={80} />
      <Bird className="w-8 h-8 text-amarelo mb-3" aria-hidden />
      <h1 className="fonte-marca text-3xl sm:text-4xl font-semibold">Obrigada por cantar com a gente!</h1>
      <p className="mt-4 max-w-md text-creme/80 leading-relaxed">
        Sua trilha de 10 lições e o questionário final foram registrados. Com sua
        participação, a pesquisa sobre personalização do aprendizado de idiomas avança —
        toda voz se aprende.
      </p>
      <Button
        variant="outline"
        className="mt-8 border-creme/40 text-creme hover:bg-creme/10 hover:text-creme bg-transparent rounded-full px-6"
        onClick={() => voltarTrilha()}
      >
        Ver minha trilha
      </Button>
    </div>
  );
}
