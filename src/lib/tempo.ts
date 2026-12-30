export const MAX_MINUTOS = 600;

// null representa uma resposta em branco. undefined impede o envio.
export function minutosInformados(texto: string): number | null | undefined {
  if (texto === "") return null;
  if (!/^\d+$/.test(texto)) return undefined;
  const minutos = Number(texto);
  return minutos <= MAX_MINUTOS ? minutos : undefined;
}
