# JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
# MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md
"""Empacota somente a saída pública do build de produção, em ordem estável."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
site = root / "tmp" / "product"
archive = root / "tmp" / "blog.zip"
if site.resolve() != site or archive.resolve() != archive:
    raise ValueError("Destino indireto")
paths = sorted(site.rglob("*"))
for page in ("index.html", "demo/index.html", "doe/index.html", "feed.xml"):
    if not (site / page).is_file():
        raise ValueError(page)
from tempfile import NamedTemporaryFile

with NamedTemporaryFile(dir=archive.parent, suffix=".part", delete=False) as temporary:
    staged = Path(temporary.name)
with ZipFile(staged, "w") as output:
    for path in paths:
        relative = path.relative_to(site)
        if path.resolve() != path or any(p.startswith(".") for p in relative.parts):
            raise ValueError(relative)
        if path.is_dir() or relative.parts[0] in ("_fixtures", "fixtures"):
            continue
        if relative.parts[0] in ("RCFs", "dist", "scripts", "tmp", "agents-governance-backups"):
            raise ValueError(relative)
        info = ZipInfo(relative.as_posix())
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        output.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED)
staged.replace(archive)
print("blog.zip", archive.stat().st_size)
