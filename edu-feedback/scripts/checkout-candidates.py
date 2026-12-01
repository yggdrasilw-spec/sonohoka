"""Fetch public Git trees only and materialize selected HTML entries for review."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import subprocess
from inventory import DIR, OWNER
from integrate import ROOT

# Source mirrors stay outside the release worktree.
MIRRORS = ROOT.parent / 'edu-feedback-sources'


def git(path,*args):
    return subprocess.run(['git','-C',str(path),*args],capture_output=True,check=True)


def develop(meta, entries):
    repo = meta['name']
    path = MIRRORS / repo
    path.mkdir(parents=True,exist_ok=True)
    if not (path/'.git').exists():
        git(path,'init','-q','-b','codex/edu-feedback-prepare')
        git(path,'remote','add','origin',f'https://github.com/{OWNER}/{repo}.git')
        git(path,'config','remote.origin.promisor','true')
        git(path,'config','remote.origin.partialclonefilter','blob:none')
    git(path,'fetch','-q','--no-tags','--depth=1','--filter=blob:none','origin',meta['default_branch'])
    ref = git(path,'rev-parse','FETCH_HEAD').stdout.decode().strip()
    git(path,'update-ref','refs/heads/codex/edu-feedback-prepare',ref)
    git(path,'read-tree',ref)
    files = git(path,'ls-tree','-r','--name-only',ref).stdout.decode().splitlines()
    candidates = sorted(set(entries) | {f for f in files if f in ('index.html','docs/index.html','app/index.html','public/index.html')})
    present = [item for item in candidates if item in files]
    if present:
        git(path,'checkout-index','--',*present)
    return dict(repository=repo,revision=ref,entries=present,html=[f for f in files if f.endswith('.html')])


def main():
    public = json.loads((DIR/'github-public.json').read_text(encoding='utf-8-sig'))
    portfolio = json.loads((DIR/'portfolio-candidates.json').read_text(encoding='utf-8'))
    repos = [r for r in public if r['name'] != 'sonohoka' and (r['has_pages'] or any(p['repository']==r['name'] for p in portfolio))]
    def collect(meta):
        try:
            return develop(meta,[p['entry'] for p in portfolio if p['repository']==meta['name']])
        except subprocess.CalledProcessError as error:
            return dict(repository=meta['name'],error=error.stderr.decode(errors='replace').strip())
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows = list(pool.map(collect,repos))
    (DIR/'remote-public-trees.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    for row in rows:
        print(row['repository'],row.get('entries',row.get('error')))


if __name__ == '__main__':
    main()
