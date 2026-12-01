"""Read-only checks of portfolio URLs and GitHub Pages deployment metadata."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from inventory import DIR


def probe(url):
    try:
        with urlopen(Request(url, headers={'User-Agent':'edu-feedback-inventory'}), timeout=12) as response:
            return dict(status=response.status, finalUrl=response.url, contentType=response.headers.get_content_type())
    except HTTPError as error:
        return dict(status=error.code)
    except (URLError,OSError) as error:
        return dict(status=None, error=str(error.reason if isinstance(error,URLError) else error))


def main():
    portfolio = json.loads((DIR/'portfolio-candidates.json').read_text(encoding='utf-8'))
    public = json.loads((DIR/'github-public.json').read_text(encoding='utf-8-sig'))
    pages = {p['name']:p for p in public}
    urls = dict.fromkeys(row['url'] for row in portfolio if row['repository'] in pages)
    urls.update({f'https://yggdrasilw-spec.github.io/{repo}/':None for repo,p in pages.items() if p['has_pages']})
    with ThreadPoolExecutor(max_workers=8) as executor:
        results = dict(zip(urls,executor.map(probe,urls)))
    (DIR/'live-checks.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'{sum(r["status"]==200 for r in results.values())}/{len(results)} HTTP 200')


if __name__ == '__main__':
    main()
