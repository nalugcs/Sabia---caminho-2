"use client";

import { Ensaio } from "./Ensaio";
import { Pia } from "./Pia";
import { useState, useRef, useLayoutEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { chamarAPI, type EstadoSessao } from "./tipos";
import { IDIOMAS, NIVEIS_DECLARADOS, TRILHA_LICOES } from "@/lib/pesquisa";
import { BotaoCopiar } from "./BotaoCopiar";
import { BookOpen, CalendarCheck, ShieldCheck, Sparkles, Feather } from "lucide-react";

interface Props {
  offlinePronto: boolean;
  onRegistrado: (code: string) => void;
  onRecuperado: (estado: EstadoSessao) => void;
  onPesquisadora: () => void;
}

type Etapa = "hero" | "tcle" | "registro" | "codigo" | "recuperar" | "troca";
type Troca = { idioma: string; concluidas: number; comprovante: string };

export function Landing({ offlinePronto, onRegistrado, onRecuperado, onPesquisadora }: Props) {
  const [etapa, setEtapa] = useState<Etapa>("hero");

  const titulo = useRef<HTMLHeadingElement>(null);
  const anterior = useRef(etapa);
  useLayoutEffect(() => {
    if (anterior.current === etapa) return;
    anterior.current = etapa;
    window.scrollTo(0, 0);
    titulo.current?.focus({ preventScroll: true });
  }, [etapa]);

  // TCLE + registro
  const [tceOk, setTceOk] = useState(false);
  const [primeiroNome, setPrimeiroNome] = useState("");
  const [sobrenome, setSobrenome] = useState("");
  const [idade, setIdade] = useState("");
  const [nivel, setNivel] = useState("");
  const [idioma, setIdioma] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [codigoGerado, setCodigoGerado] = useState("");
  const [codigoDigitado, setCodigoDigitado] = useState("");
  const [recuperando, setRecuperando] = useState(false);
  const [troca, setTroca] = useState<Troca | null>(null);
  const [erroTroca, setErroTroca] = useState(false);

  async function registrar() {
    setEnviando(true);
    try {
      const { code } = await chamarAPI<{ code: string }>("/api/registro", {
        firstName: primeiroNome,
        lastName: sobrenome,
        age: Number(idade),
        selfLevel: Number(nivel),
        language: idioma,
        tceAccepted: tceOk,
      });
      setCodigoGerado(code);
      setEtapa("codigo");
    } catch (e) {
      toast({ title: "Não foi possível registrar", description: (e as Error).message, variant: "destructive" });
    } finally {
      setEnviando(false);
    }
  }

  async function recuperar() {
    setRecuperando(true);
    setErroTroca(false);
    try {
      const estado = await chamarAPI<EstadoSessao | { troca: Troca }>("/api/sessao/recuperar", {
        code: codigoDigitado,
        comprovante: troca?.comprovante,
      });
      if ("troca" in estado) {
        setTroca(estado.troca);
        setEtapa("troca");
        return;
      }
      onRecuperado(estado);
    } catch (e) {
      if (troca) {
        setErroTroca(true);
        return;
      }
      toast({ title: "Não foi possível recuperar o progresso", description: (e as Error).message, variant: "destructive" });
    } finally {
      setRecuperando(false);
    }
  }

  const formularioValido =
    primeiroNome.trim().length > 1 &&
    sobrenome.trim().length > 1 &&
    Number(idade) >= 18 &&
    Number(idade) <= 120 &&
    nivel !== "" &&
    idioma !== "";

  return (
    <div className="min-h-screen flex flex-col">
      {/* HERO */}
      {etapa === "hero" && (
        <header className="bg-verde text-creme">
          <div className="mx-auto max-w-5xl px-6 pt-6 pb-12 sm:pt-10 sm:pb-16">
            <div className="flex items-center justify-center gap-3">
              <img src="/marca/sabia-simbolo-negative.svg" alt="Símbolo Sabiá" className="w-14 h-14" width={56} height={56} />
              <img src="/marca/sabia-wordmark-creme.svg" alt="Sabiá" className="h-12" width={180} height={48} />
            </div>
            <h1 tabIndex={-1} ref={titulo} className="fonte-marca text-center mt-5 text-4xl sm:text-5xl font-semibold leading-tight">
              Travou? A conversa continua.
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-center text-creme/90 sm:text-lg">
              Aprenda a pedir que repitam, corrigir uma troca ou combinar outro horário em inglês, espanhol e francês.
            </p>
            <div className="mx-auto max-w-sm mt-5">
              <Pia destaque fala="Vamos ensaiar? Você pode escrever ou falar, sem cadastro." dica="Toque em Ensaiar e escolha uma situação que você vai viver em breve."/>
              <div className="text-center mt-5"><Ensaio/>
                <a href="/ensaio.html" className="mt-3 block text-creme underline underline-offset-4 py-2 font-semibold">Abrir desafios e agenda de revisão</a>
                <p className="text-sm text-creme/90">A prática livre não conta para as lições da pesquisa.</p>
                {offlinePronto && <p className="mt-3 text-sm text-creme/90">Ensaio disponível offline neste navegador</p>}
              </div>
            </div>
            <h2 className="fonte-marca text-center mt-10 text-2xl">Participe da pesquisa Sabiá</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {[
                { icone: BookOpen, titulo: "Trilha de 10 lições", texto: "5 encontros de 2 lições, ~20–30 min cada, no seu ritmo." },
                { icone: Sparkles, titulo: "Professora-IA adaptativa", texto: "Pratique com IA ou siga uma conversa guiada sem nota." },
                { icone: CalendarCheck, titulo: "Questionários rápidos", texto: "5 perguntas ao fim de cada lição e um questionário final." },
              ].map((c) => (
                <div key={c.titulo} className="rounded-xl border border-creme/15 bg-verde-d/40 p-4">
                  <c.icone className="w-5 h-5 text-amarelo" aria-hidden />
                  <div className="mt-2 fonte-marca text-lg">{c.titulo}</div>
                  <p className="mt-1 text-sm text-creme/70 leading-relaxed">{c.texto}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
                size="lg"
                onClick={() => setEtapa("tcle")}
                className="bg-[#a43e20] hover:bg-[#89351c] text-creme rounded-full px-8 h-12 text-base"
              >
                Participar da pesquisa
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => setEtapa("recuperar")}
                className="bg-transparent border-creme/30 text-creme hover:bg-creme/10 hover:text-creme rounded-full px-8 h-12 text-base"
              >
                Já tenho um código
              </Button>
            </div>

            <p className="mt-8 flex items-center justify-center gap-2 text-xs text-creme/60">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden />
              Pesquisa para maiores de 18 anos. Leia o termo de consentimento antes de participar.
            </p>
          </div>
        </header>
      )}

      {/* CONTEÚDO / FLUXOS */}
      <main className="flex-1 bg-creme">
        <div className="mx-auto max-w-2xl px-6 py-10 sm:py-14">
          {etapa === "hero" && (
            <section aria-labelledby="sobre">
              <h2 id="sobre" className="fonte-marca text-2xl sm:text-3xl font-semibold">
                Como funciona a pesquisa
              </h2>
              <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-tinta/85">
                <p>
                  Esta é uma pesquisa do <b>MBA em Data Science e Analytics (USP ESALQ)</b> sobre
                  personalização do aprendizado de línguas com machine learning. Ao participar,
                  você escolhe <b>um idioma</b> (inglês, espanhol ou francês) e percorre a trilha de
                  10 lições divididas em 5 encontros.
                </p>
                <p>
                  Você pode conversar por escrito ou praticar com exercícios. A professora com IA
                  pode corrigir respostas e dar notas de 0 a 10. Se a IA estiver indisponível,
                  a conversa continua com perguntas guiadas, sem nota. O aplicativo registra, de forma pseudonimizada, o seu
                  desempenho (notas, acertos, tempo e dicas) e a sua percepção ao longo da trilha.
                </p>
                <p>
                  A participação é <b>voluntária</b> e restrita a maiores de 18 anos. A análise usa
                  apenas o seu código de participante — nunca o seu nome. Você pode encerrar a
                  participação quando quiser.
                </p>
              </div>
              <div className="mt-6 rounded-xl bg-areia/70 border border-verde/15 p-5 text-sm leading-relaxed">
                <div className="flex items-center gap-2 font-semibold">
                  <Feather className="w-4 h-4 text-[#a43e20]" aria-hidden />
                  Pesquisadora
                </div>
                <p className="mt-1.5 text-tinta/80">
                  Ana Luiza Gonçalves César · Orientador: Douglas Augusto de Paula ·
                  MBA USP/Esalq
                </p>
              </div>
            </section>
          )}

          {etapa === "tcle" && (
            <Card>
              <CardContent className="p-6 sm:p-8">
                <h1 tabIndex={-1} ref={titulo} className="fonte-marca text-2xl font-semibold">Termo de Consentimento</h1>
                <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-tinta/85">
                  <p>Ao participar desta pesquisa, você concorda que:</p>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li>Sua participação é <b>voluntária</b> e você pode sair quando quiser, sem qualquer penalidade.</li>
                    <li>Os dados coletados (desempenho nas lições e respostas dos questionários) serão usados apenas para fins acadêmicos.</li>
                    <li>Você é identificado nas análises <b>apenas por código</b>; nome e sobrenome não aparecem em relatórios.</li>
                    <li>Seus dados são tratados conforme a <b>LGPD</b> (Lei 13.709/2018) e armazenados de forma segura.</li>
                    <li>O estudo é conduzido por Ana Luiza Gonçalves César, orientado por Douglas Augusto de Paula — MBA em Data Science e Analytics, USP ESALQ.</li>
                  </ul>
                </div>
                <label className="mt-6 flex items-start gap-3 cursor-pointer">
                  <Checkbox
                    checked={tceOk}
                    onCheckedChange={(v) => setTceOk(v === true)}
                    className="mt-0.5"
                  />
                  <span className="text-[15px] leading-snug">
                    <b>Li e aceito</b> os termos acima e autorizo minha participação na pesquisa.
                  </span>
                </label>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button variant="outline" onClick={() => setEtapa("hero")}>Voltar</Button>
                  <Button
                    disabled={!tceOk}
                    onClick={() => setEtapa("registro")}
                    className="bg-verde hover:bg-verde/90 text-creme"
                  >
                    Continuar cadastro
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {etapa === "registro" && (
            <Card>
              <CardContent className="p-6 sm:p-8">
                <h1 tabIndex={-1} ref={titulo} className="fonte-marca text-2xl font-semibold">Cadastro do participante</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Campos mínimos para o estudo — nada além disso.
                </p>
                <div className="mt-6 space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="nome">Nome</Label>
                      <Input id="nome" value={primeiroNome} onChange={(e) => setPrimeiroNome(e.target.value)} placeholder="Seu primeiro nome" autoComplete="given-name" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="sobrenome">Sobrenome</Label>
                      <Input id="sobrenome" value={sobrenome} onChange={(e) => setSobrenome(e.target.value)} placeholder="Seu sobrenome" autoComplete="family-name" />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="idade">Idade</Label>
                      <Input id="idade" inputMode="numeric" value={idade} onChange={(e) => setIdade(e.target.value.replace(/\D/g, ""))} placeholder="Ex.: 27" />
                      <p className="text-xs text-muted-foreground">Participação restrita a 18 anos ou mais.</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="nivel">Nível no idioma escolhido</Label>
                      <Select value={nivel} onValueChange={setNivel}>
                        <SelectTrigger id="nivel"><SelectValue placeholder="Selecione" /></SelectTrigger>
                        <SelectContent>
                          {NIVEIS_DECLARADOS.map((n) => (
                            <SelectItem key={n.valor} value={String(n.valor)}>{n.rotulo}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <span id="escolha-idioma" className="text-sm font-medium">Qual idioma você quer praticar?</span>
                    <RadioGroup aria-labelledby="escolha-idioma" value={idioma} onValueChange={setIdioma} className="grid gap-3 sm:grid-cols-3">
                      {IDIOMAS.map((i) => (
                        <label key={i} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-4 py-3 has-[button[data-state=checked]]:border-verde has-[button[data-state=checked]]:bg-areia/50">
                          <RadioGroupItem value={i} />
                          <span className="text-[15px]">{i}</span>
                        </label>
                      ))}
                    </RadioGroup>
                    <p className="text-xs text-muted-foreground">
                      Um idioma só, do início ao fim — a trilha inteira será nesse idioma.
                    </p>
                  </div>
                </div>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Button variant="outline" onClick={() => setEtapa("tcle")}>Voltar</Button>
                  <Button
                    disabled={!formularioValido || enviando}
                    onClick={registrar}
                    className="bg-[#a43e20] hover:bg-[#89351c] text-creme"
                  >
                    {enviando ? "Registrando..." : "Criar meu código"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {etapa === "codigo" && (
            <Card className="border-verde/30">
              <CardContent className="p-6 sm:p-8 text-center">
                <h1 tabIndex={-1} ref={titulo} className="fonte-marca text-2xl font-semibold">Bem-vinda(o) à pesquisa!</h1>
                <p className="mt-2 text-[15px] text-tinta/80">
                  Guarde seu <b>código de participante</b>. Ele recupera seu progresso em
                  qualquer dispositivo, pelo mesmo link. Quem tiver esse código poderá acessar sua trilha. Guarde-o só para você.
                </p>
                <div className="mt-6 mx-auto w-fit rounded-2xl border-2 border-dashed border-ruivo/60 bg-areia/60 px-2 sm:px-10 py-6">
                  <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Seu código</div>
                  <div className="font-mono select-all break-all text-lg sm:text-2xl font-bold tracking-wide mt-1 text-verde">{codigoGerado}</div>
                </div>
                <div className="mt-4 flex justify-center">
                  <BotaoCopiar valor={codigoGerado} mostrar />
                </div>
                <Button
                  size="lg"
                  className="mt-8 bg-verde hover:bg-verde/90 text-creme rounded-full px-8 h-12"
                  onClick={() => onRegistrado(codigoGerado)}
                >
                  Começar a trilha
                  <span aria-hidden>→</span>
                </Button>
              </CardContent>
            </Card>
          )}

          {etapa === "recuperar" && (
            <Card>
              <CardContent className="p-6 sm:p-8">
                <h1 tabIndex={-1} ref={titulo} className="fonte-marca text-2xl font-semibold">Recuperar progresso</h1>
                <p className="mt-2 text-[15px] text-tinta/80">
                  Digite o código completo do cadastro, incluindo SAB-. Códigos antigos mais curtos também funcionam.
                </p>
                <form className="mt-5 flex flex-col sm:flex-row gap-3" onSubmit={(e) => {
                  e.preventDefault();
                  if (!recuperando && codigoDigitado.trim().length >= 4) void recuperar();
                }}>
                  <Input
                    value={codigoDigitado}
                    disabled={recuperando}
                    onChange={(e) => setCodigoDigitado(e.target.value.toUpperCase())}
                    placeholder="SAB-XXXXXXXXXXXX" autoComplete="off" spellCheck={false}
                    className="font-mono text-base tracking-wide h-12"
                    aria-label="Código de participante"
                  />
                  <Button
                    disabled={codigoDigitado.trim().length < 4 || recuperando}
                    type="submit"
                    className="h-12 bg-verde hover:bg-verde/90 text-creme"
                  >
                    {recuperando ? "Buscando..." : "Entrar"}
                  </Button>
                </form>
                <Button variant="link" disabled={recuperando} className="mt-4 px-0 text-[#a43e20]" onClick={() => setEtapa("hero")}>
                  ← Voltar ao início
                </Button>
              </CardContent>
            </Card>
          )}
          {etapa === "troca" && troca && (
            <Card>
              <CardContent className="p-6 sm:p-8">
                <h1 tabIndex={-1} ref={titulo} className="fonte-marca text-2xl font-semibold">Esta é a sua trilha?</h1>
                <p className="mt-3 font-semibold">{troca.idioma} · {troca.concluidas} de {TRILHA_LICOES} lições concluídas</p>
                <p className="mt-3">
                  Guarde o novo código em local privado. Ao confirmar, o código antigo deixará de funcionar em todos os aparelhos.
                </p>
                {erroTroca && <p role="alert" className="mt-3 text-[#a43e20]">
                  Não conseguimos verificar a troca. Tente novamente com o novo código. Se o problema continuar, fale com a pesquisadora.
                </p>}
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button disabled={recuperando} onClick={() => void recuperar()}
                    className="h-auto min-h-12 whitespace-normal bg-verde hover:bg-verde/90 text-creme">
                    {recuperando ? "Verificando..." : "Confirmar troca e entrar"}
                  </Button>
                  <Button variant="outline" disabled={recuperando} className="h-auto min-h-12 whitespace-normal" onClick={() => {
                    setTroca(null);
                    setErroTroca(false);
                    setCodigoDigitado("");
                    setEtapa("recuperar");
                  }}>Voltar</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* RODAPÉ */}
      <footer className="bg-verde-d text-creme/70">
        <div className="mx-auto max-w-5xl px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-2">
            <img src="/marca/sabia-simbolo-negative.svg" alt="" className="w-5 h-5 opacity-70" width={20} height={20} aria-hidden />
            Sabiá · Toda voz se aprende.
          </span>
          <div className="flex items-center gap-4">
            <span>MBA em Data Science e Analytics · USP ESALQ · 2026</span>
            <button
              type="button"
              onClick={onPesquisadora}
              className="text-creme/80 hover:text-creme underline underline-offset-2 transition-colors"
            >
              Área da pesquisadora
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
