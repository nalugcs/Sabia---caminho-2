// A fila expira antes de consumir o tempo reservado ao atendimento local.
export class Semaphoro {
  private fila = new Set<() => void>();
  constructor(
    private vagas = 2,
    private limiteFila = 20,
  ) {}

  async acquire(esperaMs: number): Promise<(() => void) | null> {
    if (this.vagas > 0) {
      this.vagas--;
      return this.liberador();
    }
    if (this.fila.size >= this.limiteFila) return null;
    return new Promise((resolve) => {
      const receber = () => {
        clearTimeout(timer);
        resolve(this.liberador());
      };
      const timer = setTimeout(() => {
        this.fila.delete(receber);
        resolve(null);
      }, esperaMs);
      this.fila.add(receber);
    });
  }

  private liberador() {
    let liberada = false;
    return () => {
      if (liberada) return;
      liberada = true;
      const proxima = this.fila.values().next().value;
      if (proxima) {
        this.fila.delete(proxima);
        proxima();
      } else this.vagas++;
    };
  }
}

export class PrazoExcedido extends Error {}
export async function comTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  ms: number,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const prazo = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const erro = new PrazoExcedido("Prazo excedido");
        reject(erro);
        controller.abort(erro);
      }, ms);
    });
    return await Promise.race([fn(controller.signal), prazo]);
  } finally {
    clearTimeout(timer);
  }
}
