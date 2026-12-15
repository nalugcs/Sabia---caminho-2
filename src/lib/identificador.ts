import { createHash } from "node:crypto";

// Identificador estável entre arquivos da mesma base. Não serve como código de entrada.
export function idPesquisa(id: string) {
  return (
    "P-" +
    createHash("sha256")
      .update("sabia-pesquisa-v1:" + id)
      .digest("hex")
      .slice(0, 16)
  );
}
export function celulaCSV(texto: string) {
  const seguro = /^\s*[=+@-]/.test(texto) ? "'" + texto : texto;
  return '"' + seguro.replaceAll('"', '""') + '"';
}
