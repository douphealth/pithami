"""Build a direct-upload Cloudflare preview with indexing disabled on every response."""
from pathlib import Path
import hashlib
import re
import subprocess
import sys
import zipfile

root = Path(__file__).resolve().parents[1]
site = root / "site"
subprocess.run(["node", "test/stamp.mjs", "--check"], cwd=root, check=True)
version = re.search("const V = 'pithami2-([0-9a-f]+)'", (site / "sw.js").read_text())[1]
dest = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "dist"
dest.mkdir(parents=True, exist_ok=True)
if dest.resolve().is_relative_to(site):
    raise ValueError("Choose a destination outside the published directory")
out = dest / ("Pithami-Preview-" + version + ".zip")
sources = {}
for path in sorted(site.rglob("*")):
    if path.is_symlink() or path.name.startswith("."):
        raise ValueError(path)
    if not path.is_file():
        continue
    name = path.relative_to(site).as_posix()
    data = path.read_bytes()
    if name == "_headers":
        data = data.rstrip() + b"\n  X-Robots-Tag: noindex, nofollow\n"
    sources[name] = data
with zipfile.ZipFile(out, "w") as archive:
    for name, data in sources.items():
        entry = zipfile.ZipInfo(name, (2026, 12, 27, 0, 0, 0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
with zipfile.ZipFile(out) as archive:
    if set(archive.namelist()) != set(sources) or any(archive.read(k) != v for k,v in sources.items()):
        raise ValueError("Archive verification failed")
print(out, len(sources), "files", out.stat().st_size, "bytes", hashlib.sha256(out.read_bytes()).hexdigest())
