"""List candidate changes between two saved Sites commits. Never copy files."""
import json, re, subprocess, sys
from pathlib import Path

def classify(path):
    if path.startswith(('public/wx-images/', 'scripts/fixtures/', 'app/api/reading-edit/', 'app/api/reteach/')) or path in {'lib/seed-data.json','lib/lesson-edition.json','lib/reader-revision.json'}:
        return 'private'
    if re.fullmatch(r'(app|lib|components|hooks|worker|db)/[a-zA-Z0-9_./()\[\]-]+\.(ts|tsx|css)',path):
        return 'inspect'
    return 'review'

def plan(repo, base, target):
    if not all(re.fullmatch('[0-9a-f]{40}', sha) for sha in (base,target)):
        raise ValueError('expected full source commit IDs')
    diff = subprocess.check_output(['git','-C',repo,'diff','--no-renames','--name-only','-z',base,target,'--'])
    return {p: classify(p) for p in diff.decode().split('\0') if p}

if __name__ == '__main__':
    base=json.loads((Path(__file__).resolve().parents[1]/'site-sync.json').read_text())['source']
    print(json.dumps(plan(sys.argv[1],base,sys.argv[2]),ensure_ascii=False))
