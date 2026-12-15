"use client";
import { useState, useRef, useEffect, useId } from "react";

export function Pia({
  fala,
  dica,
  inicio,
  idiomaDica,
  rotuloDica = "Pedir dica",
  feliz = false,
  destaque = false,
}: {
  fala: string;
  dica: string;
  inicio?: string;
  idiomaDica?: string;
  rotuloDica?: string;
  feliz?: boolean;
  destaque?: boolean;
}) {
  const [aberta, mudar] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  useEffect(() => {
    const el = botao.current;
    if (!el || feliz) return;
    const movimento = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function olhar(x: number, y: number) {
      if (movimento.matches || !el || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const caixa = el.getBoundingClientRect();
        if (!caixa.width || caixa.bottom < 0 || caixa.top > window.innerHeight)
          return;
        const dx = x - caixa.left - caixa.width * 0.58,
          dy = y - caixa.top - caixa.height * 0.4;
        const escala = 4 / Math.max(65, Math.hypot(dx, dy));
        el.style.setProperty("--olhar-x", dx * escala + "px");
        el.style.setProperty("--olhar-y", dy * escala + "px");
      });
    }
    const apontar = (e: PointerEvent) => olhar(e.clientX, e.clientY);
    const foco = (e: FocusEvent) => {
      if (!(e.target instanceof HTMLElement)) return;
      const r = e.target.getBoundingClientRect();
      olhar(r.x + r.width / 2, r.y + r.height / 2);
    };
    window.addEventListener("pointermove", apontar, { passive: true });
    window.addEventListener("pointerdown", apontar, { passive: true });
    window.addEventListener("focusin", foco);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", apontar);
      window.removeEventListener("pointerdown", apontar);
      window.removeEventListener("focusin", foco);
    };
  }, [feliz]);
  return (
    <div
      className={
        "flex items-center gap-3 text-verde text-left my-3 " +
        (destaque ? "flex-col" : "")
      }
    >
      <button
        type="button"
        ref={botao}
        aria-label="Pia, mostrar ou esconder dica"
        aria-expanded={aberta}
        onClick={() => mudar(!aberta)}
        className={
          "shrink-0 cursor-pointer rounded-full " +
          (destaque ? "pia-palco" : "bg-[#ffdf93] w-20 h-20")
        }
      >
        <svg
          key={fala + aberta}
          className={feliz || aberta ? "pia-salta" : "pia"}
          viewBox="0 0 120 120"
          aria-hidden
        >
          <defs>
            <radialGradient id={id + "pena"} cx="62%" cy="24%" r="73%">
              <stop stopColor="#448669" />
              <stop offset=".68" stopColor="#185040" />
              <stop offset="1" stopColor="#0a302b" />
            </radialGradient>
            <radialGradient id={id + "peito"} cx="45%" cy="28%" r="75%">
              <stop stopColor="#ff9953" />
              <stop offset=".7" stopColor="#ee6236" />
              <stop offset="1" stopColor="#b23b19" />
            </radialGradient>
            <linearGradient id={id + "bico"} x2="0" y2="1">
              <stop stopColor="#ffdf73" />
              <stop offset="1" stopColor="#f59518" />
            </linearGradient>
          </defs>
          <ellipse
            cx="59"
            cy="108"
            rx="34"
            ry="4"
            fill="#092922"
            opacity=".15"
          />
          <path
            d="M50 97l-4 9h-8m32-10 4 10h8"
            stroke="#693322"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <path
            fill={`url(#${id}pena)`}
            d="M38 94Q18 90 5 60L30 70Q25 26 56 22L45 10Q57 8 65 18L67 7Q79 10 77 22Q103 28 99 58Q105 104 61 101Z"
          />
          <ellipse cx="69" cy="77" rx="29" ry="22" fill={`url(#${id}peito)`} />
          <path
            fill="#ff9861"
            d="M56 80q4 4 8 0m5 0q4 4 8 0m-14 7q4 4 8 0"
            stroke="#ff9861"
            strokeWidth="3"
          />
          <path
            className="asa"
            fill="#092922"
            d="M46 58Q18 56 17 89Q54 89 46 58"
          />
          {[54, 84].map((x) => (
            <g key={x}>
              <circle cx={x} cy="47" r="15" fill="#0a352c" opacity=".55" />
              <circle cx={x} cy="46" r="14.7" fill="#fff9e8" />
              {feliz ? (
                <path
                  d={`M${x - 6} 47q6 -10 12 0`}
                  stroke="#122921"
                  fill="none"
                  strokeWidth="4"
                />
              ) : (
                <g className="pupila">
                  <g className="olho">
                    <circle cx={x} cy="46" r="8" fill="#102823" />
                    <circle cx={x + 3} cy="43" r="3" fill="white" />
                    <circle cx={x - 3} cy="49" r="1.3" fill="#fff9e8" />
                  </g>
                </g>
              )}
            </g>
          ))}
          <path
            d="M48 30q6 -6 12 -4m17 0q6 -2 12 4"
            stroke="#8cb98c"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          {feliz && (
            <g fill="#ffb52d">
              <path d="M17 25l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
              <path d="M105 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
            </g>
          )}
          <path
            fill={`url(#${id}bico)`}
            d={
              aberta ? "M58 59Q69 47 81 59L69 73Z" : "M58 59Q69 47 81 59L69 65Z"
            }
          />
        </svg>
      </button>
      <div
        aria-live="polite"
        className={
          "bg-white rounded-2xl px-4 py-3 text-sm shadow-sm " +
          (destaque ? "text-center" : "rounded-bl-sm")
        }
      >
        <strong>Pia · </strong>
        {aberta ? (
          <span lang={inicio ? undefined : idiomaDica}>{dica}</span>
        ) : (
          fala
        )}
        {aberta && inicio && (
          <details className="mt-2">
            <summary className="cursor-pointer py-1 font-semibold">
              Como começar?
            </summary>
            <span lang={idiomaDica} className="block font-semibold">
              {inicio}
            </span>
          </details>
        )}
        <button
          type="button"
          className={
            "block underline mt-1 min-h-6 font-semibold " +
            (destaque ? "mx-auto" : "")
          }
          aria-expanded={aberta}
          onClick={() => mudar(!aberta)}
        >
          {aberta ? "Voltar" : rotuloDica}
        </button>
      </div>
    </div>
  );
}
