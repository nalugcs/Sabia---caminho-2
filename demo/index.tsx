import { createRoot } from "react-dom/client";
import { Ensaio } from "../src/components/sabia/Ensaio";
import { Pia } from "../src/components/sabia/Pia";

function Demo() {
  return (
    <main className="min-h-dvh bg-verde text-creme flex items-center justify-center px-5 py-6">
      <div className="text-center max-w-2xl">
        <div className="fonte-marca text-4xl text-amarelo">Sabiá</div>
        <h1 className="fonte-marca text-4xl sm:text-6xl mt-4 mb-4">
          Travou?
          <br />A conversa continua.
        </h1>
        <p className="max-w-md mx-auto text-lg">
          Treine o que dizer quando o pedido vem errado, o horário muda ou você
          não entende o anúncio.
        </p>
        <div className="max-w-sm mx-auto my-4">
          <Pia
            destaque
            fala="Escolha uma cena e responda por voz ou por escrito."
            dica="Comece na estação e depois tente pedir para repetir no aeroporto."
          />
        </div>
        <Ensaio />
        {location.protocol !== "file:" && (
          <div className="text-sm mt-4">
            <p>Ensaio livre · A trilha da pesquisa precisa de conexão.</p>
            <a className="inline-block underline py-2" href="/">
              Tentar abrir o Sabiá online
            </a>
          </div>
        )}
        <p className="mt-6 text-sm">Inglês · Espanhol · Francês</p>
        <p className="mt-3 text-xs text-creme/80">
          Sem cadastro. A revisão fica neste navegador.
          <br />O áudio usa as vozes disponíveis no dispositivo.
        </p>
      </div>
    </main>
  );
}
createRoot(document.getElementById("app")!).render(<Demo />);
