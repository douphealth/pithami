"""Verify every public byte in a Pages deployment against the backup or the current site."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
import time

root = Path(__file__).resolve().parents[1]
site = root / 'site'
manifest = json.loads((root / 'test' / 'production-ff9640a9.json').read_text())
origin = sys.argv[1].rstrip('/') if len(sys.argv)>1 else manifest['origin']
if not re.fullmatch(r'https://([a-z0-9-]+\.)?pithami\.pages\.dev', origin):
    raise SystemExit('Expected the Pithami Cloudflare Pages origin')
original = origin==manifest['origin']
if original:
    assets = manifest['sha256']
else:
    assets = {p.relative_to(site).as_posix():sha256(p.read_bytes()).hexdigest()
              for p in site.rglob('*') if p.is_file() and p.name!='_headers'}

def verify(name):
    public_path = name.removesuffix('index.html') if name=='index.html' or name.endswith('/index.html') else name
    for attempt in range(3):
        data = subprocess.run(['curl','-fsS','--max-time','60',origin+'/'+public_path],capture_output=True)
        if data.returncode==0 and sha256(data.stdout).hexdigest()==assets[name]:
            return None
        if attempt<2:
            time.sleep(1+attempt)
    return name

with ThreadPoolExecutor(max_workers=8) as pool:
    failures = [v for v in pool.map(verify,assets) if v]
print(origin, len(assets)-len(failures), 'of', len(assets), 'files matched')
if failures:
    raise SystemExit('Unavailable or different files: '+', '.join(failures))
