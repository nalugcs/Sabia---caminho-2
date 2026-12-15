import shutil
import tempfile
import unittest
from pathlib import Path
from empacotar import publicar_local

class Pacote(unittest.TestCase):
    def setUp(self):
        local = tempfile.TemporaryDirectory()
        self.addCleanup(local.cleanup)
        self.site = Path(local.name) / "site"
        self.zip = Path(local.name) / "site.zip"
        shutil.copytree("dist-livre", self.site)

    def test_repetir(self):
        publicar_local(self.site, self.zip)
        anterior = self.zip.read_bytes()
        publicar_local(self.site, self.zip)
        self.assertEqual(self.zip.read_bytes(), anterior)

    def test_nao_substitui_copia_valida(self):
        publicar_local(self.site, self.zip)
        anterior = self.zip.read_bytes()
        (self.site / ".env").write_text("TESTE")
        with self.assertRaisesRegex(ValueError, "Conjunto"):
            publicar_local(self.site, self.zip)
        self.assertEqual(self.zip.read_bytes(), anterior)

    def test_worker_obsoleto(self):
        with (self.site / "index.html").open("a") as html:
            html.write(" ")
        with self.assertRaisesRegex(ValueError, "offline"):
            publicar_local(self.site,self.zip)

    def test_escopo(self):
        with (self.site / "sw.js").open("a") as worker:
            worker.write("\n// /api/registro")
        with self.assertRaisesRegex(ValueError, "restrita"):
            publicar_local(self.site,self.zip)

if __name__ == "__main__":
    unittest.main()
