"""Verifica a saída estática e gera um ZIP determinístico somente com arquivos públicos."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import re
import struct
import tempfile

ARQUIVOS = ("index.html", "manifest.webmanifest", "sw.js",
            "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png")


def exigir(condicao, motivo):
    if not condicao:
        raise ValueError(motivo)


def validar(raiz):
    exigir(raiz.is_dir() and not raiz.is_symlink(), "Pasta de distribuição inválida")
    encontrados = set()
    for item in raiz.rglob("*"):
        exigir(not item.is_symlink(), "Link simbólico na distribuição")
        if not item.is_dir():
            encontrados.add(item.relative_to(raiz).as_posix())
    exigir(encontrados == set(ARQUIVOS), "Conjunto de arquivos diferente do previsto")
    dados = {nome: (raiz / nome).read_bytes() for nome in ARQUIVOS}
    html = dados["index.html"]
    worker = dados["sw.js"]
    digest = sha256(html).hexdigest().encode()
    exigir(b'const assinatura = "' + digest + b'"' in worker, "Versão offline divergente")
    exigir(b"self.registration.scope" in worker and b"sabia-livre-v1-" in worker, "Worker incorreto")
    exigir(b"SIL OPEN FONT LICENSE" in html and html.count(b"data:font/woff2") >= 2, "Fontes ou créditos ausentes")
    exigir(len(html) < 800000, "HTML passou do limite de 800 kB definido para o pacote")
    proibidos = rb'(/api/|sabia_codigo|postgresql://|RESEARCHER_PIN|GOOGLE_API_KEY|GROQ_API_KEY|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|AIza[0-9A-Za-z_-]{35}|gsk_[a-zA-Z0-9]{35,})'
    for nome, conteudo in dados.items():
        exigir(not re.search(proibidos, conteudo), "Referência restrita em " + nome)
    manifesto = json.loads(dados["manifest.webmanifest"])
    exigir(manifesto["start_url"] == manifesto["scope"] == "./", "Escopo incompatível")
    for icone in manifesto["icons"]:
        exigir(icone["src"].startswith("./icons/") and icone["src"][2:] in dados, "Ícone não encontrado")
    for tamanho in (180, 192, 512):
        png = dados[f"icons/icon-{tamanho}.png"]
        exigir(png.startswith(b"\x89PNG\r\n\x1a\n") and struct.unpack(">II", png[16:24]) == (tamanho, tamanho), "Dimensão incorreta")
    return dados


def publicar_local(raiz, saida):
    dados = validar(raiz)
    with tempfile.TemporaryDirectory(dir=saida.parent) as pasta:
        temp = Path(pasta) / "pacote.zip"
        with ZipFile(temp, "w") as pacote:
            for nome in ARQUIVOS:
                info = ZipInfo(nome, (2026, 1, 1, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                pacote.writestr(info, dados[nome], compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(temp) as pacote:
            exigir(pacote.testzip() is None and all(pacote.read(k) == v for k,v in dados.items()), "Falha de integridade")
        temp.replace(saida)
    print(saida, len(dados), "arquivos", sha256(saida.read_bytes()).hexdigest())


if __name__ == "__main__":
    publicar_local(Path("dist-livre"), Path("Sabia-Livre.zip"))
