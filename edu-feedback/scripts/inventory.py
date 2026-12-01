"""Collect candidates from the portfolio, GitHub Pages list and local Git trees."""
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
import json
import os
import subprocess
from integrate import ROOT, Page

OWNER = 'yggdrasilw-spec'
HOST = f'{OWNER}.github.io'
PORTFOLIO = f'https://{HOST}/sonohoka/app_links_portfolio.html'
DIR = ROOT / 'edu-feedback/registry'


def git(root, *args):
    return subprocess.run(['git','-C',str(root),*args],capture_output=True,encoding='utf-8',check=True).stdout.strip()


def candidates(portfolio):
    source = portfolio.read_text(encoding='utf-8')
    page = Page(source)
    for card in page.elements:
        id = card['attrs'].get('id','')
        if card['tag'] != 'article' or not id.startswith('app-'):
            continue
        title = ''
        for item in page.elements:
            if card['start'] < item['start'] < card.get('end',0) and item['tag'] in ('h2','h3'):
                title = ''.join(__import__('re').sub('<[^>]*>', '', source[item['start_end']:item.get('end',0)]).splitlines()).strip()
                title = __import__('html').unescape(title)
                break
        for el in page.elements:
            attrs = el['attrs']
            if card['start'] < el['start'] < card.get('end',0) and el['tag'] == 'a' and 'primary' in attrs.get('class','').split() and attrs.get('href'):
                target = urlsplit(urljoin(PORTFOLIO,attrs['href']))
                url = target._replace(query='',fragment='').geturl()
                if target.netloc != HOST:
                    yield dict(portfolio=id,name=title,url=url,repository=None,entry=None,audience=card['attrs'].get('data-audience'))
                    continue
                repo, _, entry = unquote(target.path).lstrip('/').partition('/')
                if not entry or entry.endswith('/'):
                    entry += 'index.html'
                yield dict(portfolio=id,name=title,url=url,repository=repo,entry=entry,audience=card['attrs'].get('data-audience'))


def main():
    home = Path(os.environ['USERPROFILE'])
    repo_meta = {r['name']:r for r in json.loads((DIR/'github-public.json').read_text(encoding='utf-8-sig'))}
    status = []
    for path in sorted(home.iterdir()):
        if not (path/'.git').exists():
            continue
        if path.name not in repo_meta:
            continue
        branch = f'origin/{repo_meta[path.name]["default_branch"]}'
        try:
            sha = git(path,'rev-parse','--verify',branch)
            entries = git(path,'ls-tree','--name-only','-r',sha)
            files = [entry for entry in entries.splitlines() if entry.endswith('.html')]
        except subprocess.CalledProcessError:
            sha, files = None, []
        status.append(dict(repository=path.name,revision=sha,html=files))
    rows = list(candidates(ROOT/'app_links_portfolio.html'))
    (DIR/'portfolio-candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (DIR/'local-public-trees.json').write_text(json.dumps(status,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'{len(rows)} portfolio links across {len(set(row["repository"] for row in rows))} origins')
    print(Counter(row['repository'] for row in rows))


if __name__ == '__main__':
    main()
