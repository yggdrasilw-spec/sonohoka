"""Install a reviewed mount at a named HTML element without reserializing the page."""
import argparse
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / 'edu-feedback/registry/apps.json'
SCRIPT = 'https://yggdrasilw-spec.github.io/sonohoka/edu-feedback/v1/feedback.mjs'
ID = re.compile(r'[a-z][a-z0-9-]{4,79}\Z')
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
UNSAFE = set('script style select textarea input canvas iframe template dialog button a option svg math'.split())


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source = source
        self.starts = [0, *(m.end() for m in re.finditer('\n', source))]
        self.stack = []
        self.elements = []
        self.feed(source)
        self.close()

    def source_offset(self):
        line, col = self.getpos()
        return self.starts[line - 1] + col

    def handle_starttag(self, tag, attrs):
        element = {
            'tag': tag, 'attrs': dict(attrs), 'start': self.source_offset(),
            'start_end': self.source_offset() + len(self.get_starttag_text()),
            'ancestors': tuple((item['tag'], item['attrs']) for item in self.stack)
        }
        self.elements.append(element)
        if tag not in VOID:
            self.stack.append(element)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.stack.pop()

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i]['tag'] == tag:
                self.stack[i]['end'] = self.source_offset()
                self.stack[i]['end_end'] = self.source.index('>', self.source_offset()) + 1
                del self.stack[i:]
                return


def elements(page, selector):
    typed = re.fullmatch(r'([a-z][a-z0-9-]*)?([.#][A-Za-z_][\w-]*)?', selector)
    if not typed or not selector:
        raise ValueError(f'Use a tag, #id or .class selector: {selector}')
    tag, name = typed.groups()
    return [item for item in page.elements if (not tag or item['tag'] == tag) and (
        not name or (name[0] == '#' and item['attrs'].get('id') == name[1:]) or
        (name[0] == '.' and name[1:] in item['attrs'].get('class', '').split())
    )]


def make_markup(app, version):
    values = {'data-edu-feedback': app['appId'], 'data-edu-title': app['name']}
    if version:
        values['data-edu-version'] = version
    if app.get('screenId'):
        values['data-edu-screen'] = app['screenId']
    if app.get('dynamicTarget'):
        values['data-edu-target'] = app['dynamicTarget']
        values['hidden'] = ''
    if app.get('teacherReview'):
        values['data-edu-teacher-review'] = app['teacherReview']
    if app.get('compact'):
        values['data-edu-compact'] = ''
    if app.get('iconOnly'):
        values['data-edu-icon-only'] = ''
    attrs = ' '.join(f'{key}="{html.escape(value, quote=True)}"' for key, value in values.items())
    return f'<span {attrs}></span>'


def install(source, app, script_url, version=None):
    page = Page(source)
    matches = elements(page, app['anchor'])
    if len(matches) != 1:
        raise ValueError(f'Expected one placement element, found {len(matches)}: {app["anchor"]}')
    anchor = matches[0]
    mode = app.get('placement', 'inside')
    lineage = anchor['ancestors'] + (((anchor['tag'], anchor['attrs']),) if mode == 'inside' else ())
    allowed_dialog = app.get('dialogMount') == anchor['attrs'].get('id') and anchor['tag'] == 'dialog'
    if any(tag in UNSAFE and not (tag == 'dialog' and allowed_dialog) for tag, _ in lineage) or not any(tag == 'body' for tag, _ in lineage):
        raise ValueError('Placement must be in a non-interactive HTML container inside body')
    marked = [el for el in page.elements if 'data-edu-feedback' in el['attrs']]
    scripts = [el for el in page.elements if 'data-edu-feedback-loader' in el['attrs']]
    desired = make_markup(app, version)
    script = f'<script type="module" data-edu-feedback-loader src="{html.escape(script_url, quote=True)}"></script>'
    if marked or scripts:
        if len(marked) != 1 or len(scripts) != 1 or marked[0]['attrs']['data-edu-feedback'] != app['appId']:
            raise ValueError('Existing integration is incomplete, duplicated, or belongs to another ID')
        if marked[0]['tag'] != 'span' or scripts[0]['tag'] != 'script':
            raise ValueError('Existing integration must use span and script elements')
        at = marked[0]['start']
        is_at_anchor = (anchor['start_end'] <= at < anchor['end'] if mode == 'inside' else
                        anchor['end_end'] <= at and not source[anchor['end_end']:at].strip())
        if not is_at_anchor:
            raise ValueError('Existing mount moved from the registered placement')
        for el, replacement in sorted(zip([marked[0], scripts[0]], [desired, script]),
                                      key=lambda pair: pair[0]['start'], reverse=True):
            source = source[:el['start']] + replacement + source[el['end_end']:]
        return source

    position = anchor['end_end' if mode == 'after' else 'end']
    bodies = elements(page, 'body')
    if len(bodies) != 1 or 'end' not in bodies[0]:
        raise ValueError('Explicit body closing tag required')
    insertions = {position:[desired]}
    insertions.setdefault(bodies[0]['end'],[]).append(script)
    for offset, markup in sorted(insertions.items(), reverse=True):
        line_start = source.rfind('\n',0,offset) + 1
        line_end = source.find('\n',offset)
        ending = '\r\n' if line_end > 0 and source[line_end-1]=='\r' else '\n'
        prefix = source[line_start:offset]
        if not prefix.strip():
            offset = line_start
            markup = ''.join(prefix + line + ending for line in markup)
        else:
            markup = ending + ending.join(markup) + ending
        source = source[:offset] + markup + source[offset:]
    return source


def app_sources(app):
    return [app['source'], *([app['mirror']] if app.get('mirror') else []), *app.get('additionalSources', [])]


def validate_registry(apps):
    ids = set()
    urls = set()
    paths = set()
    for app in apps:
        url = urlsplit(app['url'])
        sources = [Path(source) for source in app_sources(app)]
        identities = {(app['repository'], source.as_posix()) for source in sources}
        if (not ID.fullmatch(app['appId']) or app['appId'] in ids or not app['name'] or
                not url.netloc or url.scheme != 'https' or url.query or url.fragment or app['url'] in urls or
                any(p.is_absolute() or '..' in p.parts for p in sources) or len(identities) != len(sources) or
                identities & paths):
            raise ValueError(f'Invalid or duplicate registry row: {app["appId"]}')
        ids.add(app['appId'])
        urls.add(app['url'])
        paths.update(identities)
    return apps


def registry():
    return validate_registry(json.loads(REGISTRY.read_text(encoding='utf-8-sig')))


def register(args):
    required = ('app', 'name', 'url', 'source', 'anchor')
    if not all(getattr(args, key) for key in required):
        raise ValueError('register requires --app --name --url --source --anchor')
    app = dict(appId=args.app, name=args.name, url=args.url, repository=args.repo,
               source=Path(args.source).as_posix(), anchor=args.anchor,
               placement=args.placement, integration='staged')
    if args.version:
        app['version'] = args.version
    apps = registry()
    prior = next((row for row in apps if row['appId'] == args.app),None)
    if prior:
        if any(prior.get(key, 'inside' if key == 'placement' else None) != value for key,value in app.items()):
            raise ValueError('ID already exists. Review registry edits explicitly to rename or move an app.')
        print(f'{args.app}: already registered')
        return
    approved = validate_registry([*apps,app])
    path = args.source_root / app['source']
    install(path.read_text(encoding='utf-8'),app,args.script_url,args.version)
    if not args.dry_run:
        REGISTRY.write_text(json.dumps(approved,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'{args.app}: ' + ('would register' if args.dry_run else 'registered'))


def portfolio_selection(source, numbers, exceptions, apps):
    page = Page(source)
    selected = []
    if len(set(numbers)) != len(numbers):
        raise ValueError('Duplicate number in release scope')
    reasons = {}
    for item in exceptions:
        number, separator, reason = item.partition('=')
        if not separator or not reason.strip() or number not in numbers or number in reasons:
            raise ValueError('Each exception needs a unique release number and an explicit reason (NUMBER=REASON)')
        reasons[number] = reason.strip()
    staged = {app['appId']: app for app in apps if app['integration'] == 'staged'}

    def landing(url):
        value = urlsplit(url)
        path = value.path.removesuffix('/index.html').rstrip('/')
        return value.scheme, value.netloc, path

    portfolio_url = urljoin(SCRIPT, '../../app_links_portfolio.html')
    for number in numbers:
        if not re.fullmatch(r'[1-9][0-9]*', number):
            raise ValueError(f'Invalid portfolio number: {number}')
        card_id = 'app-' + number
        cards = elements(page, 'article#' + card_id)
        if len(cards) != 1:
            raise ValueError(f'Expected one portfolio card #{number}')
        if number in reasons:
            continue
        app = staged.get('edu-' + card_id)
        if not app:
            raise ValueError(f'Portfolio #{number}: missing staged feedback registration')
        links = [el['attrs']['href'] for el in elements(page, 'a')
                 if 'primary' in el['attrs'].get('class', '').split()
                 and 'href' in el['attrs']
                 and any(tag == 'article' and attrs.get('id') == card_id for tag, attrs in el['ancestors'])]
        if len(links) != 1 or landing(urljoin(portfolio_url, links[0])) != landing(app['url']):
            raise ValueError(f'Portfolio #{number}: primary link differs from feedback registry URL')
        selected.append(app)
    return selected, reasons


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['register', 'install', 'verify'])
    parser.add_argument('--app')
    parser.add_argument('--portfolio-app', action='append', default=[], metavar='NUMBER',
                        help='Verify one of the numbered cards in the independent publication scope. Repeat for each card.')
    parser.add_argument('--portfolio-exception', action='append', default=[], metavar='NUMBER=REASON')
    parser.add_argument('--repo', default='sonohoka')
    parser.add_argument('--source-root', type=Path, default=ROOT)
    parser.add_argument('--script-url', default=SCRIPT)
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--name')
    parser.add_argument('--url')
    parser.add_argument('--source')
    parser.add_argument('--anchor')
    parser.add_argument('--placement',choices=['inside','after'],default='inside')
    parser.add_argument('--version')
    args = parser.parse_args()
    if (args.portfolio_app or args.portfolio_exception) and (
        args.action != 'verify' or args.app or args.repo != 'sonohoka' or not args.portfolio_app
    ):
        parser.error('Portfolio scope applies to sonohoka verify and must name its cards')
    if args.action == 'register':
        try:
            register(args)
        except (OSError,ValueError,KeyError) as error:
            parser.exit(1,str(error)+'\n')
        return
    apps = registry()
    excluded = {}
    if args.portfolio_app:
        try:
            portfolio = (args.source_root / 'app_links_portfolio.html').read_text(encoding='utf-8')
            selected, excluded = portfolio_selection(portfolio, args.portfolio_app, args.portfolio_exception, apps)
        except (OSError, ValueError, KeyError) as error:
            parser.exit(1, str(error) + '\n')
    else:
        selected = [app for app in apps if app['repository'] == args.repo and
                    (app['appId'] == args.app if args.app else app['integration'] == 'staged')]
        if not selected:
            parser.error('No registered app selected')
    problems = []
    for app, file in ((app,file) for app in selected for file in app_sources(app)):
        path = args.source_root / file
        try:
            original = path.read_bytes().decode('utf-8')
            mount = app
            if file in app.get('additionalSources', []):
                mount = {**app, 'screenId': Path(file).stem}
            modified = install(original, mount, args.script_url, app.get('version'))
            if modified != original:
                if args.action == 'verify':
                    problems.append(f'{app["appId"]} ({file}): integration missing or mismatched')
                elif not args.dry_run:
                    path.write_bytes(modified.encode('utf-8'))
                print(f'{app["appId"]}: ' + ('would update' if args.dry_run else 'difference'))
        except (OSError, ValueError, KeyError) as error:
            problems.append(f'{app["appId"]} ({file}): {error}')
    if problems:
        parser.exit(1, '\n'.join(problems) + '\n')
    for number, reason in excluded.items():
        print(f'Portfolio #{number}: explicitly excluded ({reason})')
    print(f'{len(selected)} app(s) checked')


if __name__ == '__main__':
    main()
