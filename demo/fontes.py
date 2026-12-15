"""Execute na raiz com Python, fonttools e brotli para atualizar os WOFF2."""
from pathlib import Path
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.ttLib import TTFont

for nome in ("Fraunces", "Inter"):
    origem = Path("src/app/fonts") / f"{nome}-var.ttf"
    saida = Path("demo/fonts") / f"{nome}.woff2"
    saida.parent.mkdir(exist_ok=True)
    fonte = TTFont(origem, recalcTimestamp=False)
    eixos = {a.axisTag: a.defaultValue for a in fonte["fvar"].axes if a.axisTag != "wght"}
    if nome == "Fraunces":
        eixos["opsz"] = 36
    letras = set(fonte.getBestCmap())
    manter = {n for n in letras if n <= 0x036f or 0x1e00 <= n <= 0x219f or n == 0xfeff}
    opcoes = subset.Options()
    opcoes.name_IDs += [13, 14]
    corte = subset.Subsetter(options=opcoes)
    corte.populate(unicodes=manter)
    corte.subset(fonte)
    instantiateVariableFont(fonte, eixos, inplace=True)
    fonte.flavor = "woff2"
    fonte.save(saida)
    final = TTFont(saida)
    assert manter <= set(final.getBestCmap())
    assert set(map(ord,"áàâãçéêèëíîïñôóõöúùûüœ¿¡ÁÀÂÃÇÉÊÈËÍÎÏÑÔÓÕÖÚÙÛÜŒ’“”…")) <= set(final.getBestCmap())
    print(nome, len(manter), saida.stat().st_size)
