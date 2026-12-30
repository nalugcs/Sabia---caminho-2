"""Valida somente uma cópia descartável do Sabiá, sem importar o .env da raiz."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

RAIZ = Path(__file__).resolve().parents[1]
ARQUIVOS = (
    "package.json", "bun.lock", "next.config.ts", "tsconfig.json",
    "eslint.config.mjs", "postcss.config.mjs", "tailwind.config.ts",
)
PASTAS = ("src", "demo", "tests", "prisma", "public")
TESTES = (
    "entrada-qa.cjs", "offline-qa.cjs", "atividades-qa.mjs",
    "questionarios-qa.mjs", "acesso-distribuido-qa.mjs",
    "restauracao-qa.mjs", "trilha-qa.mjs",
)


def preparar(destino):
    def ignorar(pasta, nomes):
        return [n for n in nomes if n.startswith(".env") or n in
                {".DS_Store", "__pycache__", "node_modules", ".git", ".next"}
                or Path(pasta, n).is_symlink()]

    for nome in PASTAS:
        if (RAIZ / nome).is_symlink():
            raise ValueError(nome)
        shutil.copytree(RAIZ / nome, destino / nome, ignore=ignorar)
    (destino / "scripts").mkdir()
    for nome in (*ARQUIVOS, *("scripts/" + n for n in TESTES)):
        if (RAIZ / nome).is_symlink():
            raise ValueError(nome)
        shutil.copyfile(RAIZ / nome, destino / nome)


def verificar(destino, navegador):
    preparar(destino)
    env = {k: os.environ[k] for k in ("PATH", "HOME", "TMPDIR", "LANG", "PLAYWRIGHT_BROWSERS_PATH")
           if k in os.environ}
    env.update(NEXT_TELEMETRY_DISABLED="1", CI="1")

    def rodar(*args):
        print("+", *args, flush=True)
        subprocess.run(args, cwd=destino, env=env, check=True)

    rodar("bun", "install", "--frozen-lockfile")
    rodar("bun", "run", "db:generate")
    rodar("bun", "test", "tests/")
    rodar("bun", "run", "lint")
    rodar("bun", "run", "build")
    standalone = destino / ".next/standalone"
    if not (standalone / "server.js").is_file() or any(standalone.rglob(".env*")):
        raise RuntimeError("Servidor ausente ou arquivo de ambiente no pacote.")
    rodar("bun", "run", "build:livre")
    rodar(sys.executable, "-B", "-m", "unittest", "discover", "-s", "demo")
    if navegador:
        # Instala ferramentas só na cópia, depois do build com o lock original.
        rodar("bun", "add", "--ignore-scripts", "playwright@1.61.1",
              "embedded-postgres@18.7.0-beta.19")
        rodar("node", "-e", "require.resolve('axe-core/axe.min.js')")
        for nome in TESTES:
            if nome != "restauracao-qa.mjs":
                rodar("node", "scripts/" + nome)
                continue
            # O processo pode encerrar com zero antes de concluir o segundo cluster.
            resultado = subprocess.run(
                ["node", "scripts/" + nome], cwd=destino, env=env,
                check=True, stdout=subprocess.PIPE, text=True, timeout=300,
            )
            print(resultado.stdout, end="", flush=True)
            if resultado.stdout.strip().splitlines()[-1:] != ["RESTAURAÇÃO VERIFICADA"]:
                raise RuntimeError("Ensaio de recuperação interrompido.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--integracao", action="store_true",
                        help="Inclui Chromium e PostgreSQL descartável.")
    with tempfile.TemporaryDirectory(prefix="sabia-check-") as tmp:
        verificar(Path(tmp), parser.parse_args().integracao)
    print("Verificação concluída.")
