import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from integrate import install, SCRIPT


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


if __name__ == '__main__':
    unittest.main()
