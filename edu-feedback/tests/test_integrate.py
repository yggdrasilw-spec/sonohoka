import sys
from pathlib import Path
import unittest
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from integrate import install, main, portfolio_selection, validate_registry, SCRIPT


class InstallerTest(unittest.TestCase):
    def setUp(self):
        self.html = '<!doctype html><head><title>算数</title></head><body><header><h1>算数</h1></header><main>教材</main></body>'
        self.app = {'appId':'math-new-lesson','name':'九九 & 算数','anchor':'header'}

    def test_new_html_is_idempotent_and_baseline_is_preserved(self):
        changed = install(self.html,self.app,SCRIPT,'012abc')
        self.assertIn('<h1>算数</h1>',changed)
        self.assertIn('<main>教材</main>',changed)
        self.assertIn('data-edu-title="九九 &amp; 算数"',changed)
        self.assertEqual(install(changed,self.app,SCRIPT,'012abc'),changed)
        self.assertEqual(changed.count('data-edu-feedback-loader'),1)

    def test_mismatched_id_and_interactive_anchor_fail(self):
        changed = install(self.html,self.app,SCRIPT)
        with self.assertRaises(ValueError):
            install(changed,{**self.app,'appId':'other-lesson'},SCRIPT)
        with self.assertRaises(ValueError):
            install(self.html.replace('<header>','<header><button id="action"></button>'),
                    {**self.app,'anchor':'#action'},SCRIPT)
        with self.assertRaises(ValueError):
            install(self.html.replace('<main>','<main><header></header>'),self.app,SCRIPT)

    def test_verify_can_detect_missing_component(self):
        changed = install(self.html,self.app,SCRIPT)
        self.assertNotEqual(changed,self.html)
        with self.assertRaises(ValueError):
            install(changed.replace('data-edu-feedback-loader','data-other'),self.app,SCRIPT)

    def test_verify_requires_each_page_for_a_registered_app(self):
        app = {**self.app, 'repository': 'sonohoka', 'url': 'https://example.org/lesson/',
               'source': 'index.html', 'integration': 'staged', 'additionalSources': ['part1.html']}
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'index.html').write_text(install(self.html, app, SCRIPT), encoding='utf-8')
            lesson = root / 'part1.html'
            lesson.write_text(self.html, encoding='utf-8')
            args = ['integrate.py', 'verify', '--app', app['appId'], '--source-root', directory]
            with patch('integrate.registry', return_value=[app]), patch.object(sys, 'argv', args):
                with self.assertRaises(SystemExit) as failure:
                    main()
                self.assertEqual(failure.exception.code, 1)
                lesson.write_text(install(self.html, {**app, 'screenId': 'part1'}, SCRIPT), encoding='utf-8')
                main()

    def test_additional_page_cannot_share_another_apps_path(self):
        app = {**self.app, 'repository': 'sonohoka', 'url': 'https://example.org/lesson/',
               'source': 'index.html', 'additionalSources': ['part1.html']}
        other = {**app, 'appId': 'other-lesson', 'url': 'https://example.org/other/',
                 'source': 'part1.html', 'additionalSources': []}
        with self.assertRaises(ValueError):
            validate_registry([app, other])

    def test_portfolio_scope_cannot_omit_unregistered_cards(self):
        portfolio = ('<article id="app-188"><a class="btn primary" href="lesson-a/">Open</a></article>'
                     '<article id="app-189"><a class="btn primary" href="lesson-b/">Open</a></article>')
        app = {**self.app, 'appId': 'edu-app-188', 'integration': 'staged',
               'url': 'https://yggdrasilw-spec.github.io/sonohoka/lesson-a/index.html'}

        with self.assertRaisesRegex(ValueError, '#189: missing'):
            portfolio_selection(portfolio, ['188', '189'], [], [app])
        selected, excluded = portfolio_selection(portfolio, ['188', '189'], ['189=explicit decision'], [app])
        self.assertEqual(selected, [app])
        self.assertEqual(excluded, {'189': 'explicit decision'})
        with self.assertRaisesRegex(ValueError, 'explicit reason'):
            portfolio_selection(portfolio, ['188', '189'], ['189= '], [app])
        with self.assertRaisesRegex(ValueError, '#188: primary link'):
            portfolio_selection(portfolio, ['188'], [], [{**app, 'url': 'https://example.org/lesson-a/'}])


if __name__ == '__main__':
    unittest.main()
