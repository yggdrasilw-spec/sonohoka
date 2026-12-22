import contextlib
import importlib.util
import io
from pathlib import Path
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location(
    "feedback_rest", Path(__file__).resolve().parents[1] / "scripts" / "feedback-rest.py")
rest = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rest)
ID = "00000000-0000-4000-8000-000000000010"
APP = "edu-app-186"
TITLE = "10・100をもとにして かずをみよう"
URL = "https://yggdrasilw-spec.github.io/sonohoka/10en100en_matomari.html"
META = {"fields": {"name": {"stringValue": TITLE},
                   "url": {"stringValue": URL},
                   "accepting": {"booleanValue": True}}}

class FakeResponse:
    def __init__(self, status, payload):
        self.status_code = status
        self.payload = payload

    def json(self):
        assert self.status_code == 200, "error response bodies must never be read"
        return self.payload

class FakeSession:
    def __init__(self, responses):
        self.responses, self.calls = list(responses), []

    def request(self, verb, url, **kwargs):
        self.calls.append((verb, url, kwargs))
        self.last = self.responses.pop(0)
        return FakeResponse(*self.last)

class RestTest(unittest.TestCase):
    def execute(self, argv, responses, tty=False):
        session = FakeSession(responses)
        result = rest.execute(rest.parser().parse_args(argv), rest.Firestore(session),
                              tty, lambda: {APP: (TITLE, URL)})
        self.assertEqual(session.responses, [])
        self.assertTrue(all(not kwargs["allow_redirects"] for _, _, kwargs in session.calls))
        self.assertTrue(all(url.startswith(rest.BASE) for _, url, _ in session.calls))
        return result, session.calls

    def test_live_registry_metadata_fixture(self):
        rows = rest.registry()
        self.assertEqual(set(rows), set(rest.ALLOWED_IDS))
        self.assertEqual(rows[APP], (TITLE, URL))

    def test_default_reads_15_public_app_docs(self):
        result, calls = self.execute([], [(404, None)] * 15)
        self.assertEqual(len(result), 15)
        self.assertTrue(all(not row["registered"] for row in result))
        self.assertEqual([v for v, _, _ in calls], ["GET"] * 15)

    def test_list_projects_safe_fields_no_text_or_uid(self):
        result, calls = self.execute(["list"], [(200, [{"document":{
            "name": "feedback/" + ID, "fields":{"appId":{"stringValue": APP},
            "comment":{"stringValue":"never-return"}, "uid":{"stringValue":"never-return"}}}}])])
        self.assertEqual(result[0]["id"], ID)
        self.assertNotIn("never-return", str(result))
        query = calls[0][2]["json"]["structuredQuery"]
        self.assertEqual(query["limit"], 20)
        self.assertEqual(set(field["fieldPath"] for field in query["select"]["fields"]),
                         set(rest.LIST_FIELDS))
        self.assertTrue(calls[0][1].endswith(":runQuery"))  # POST but read-only query

    def test_show_requires_interactive_private_mode(self):
        for argv, tty in [(["show", ID], True), (["show", ID, "--private-terminal"], False)]:
            with self.assertRaises(rest.SafeError):
                self.execute(argv, [], tty)
        body, calls = self.execute(["show", ID, "--private-terminal"],
                                   [(200, {"fields": {"comment": {"stringValue": "あ\x1b[2J"}}})], True)
        self.assertEqual(body, "あ\ufffd[2J")
        self.assertEqual(calls[0][2]["params"], {"mask.fieldPaths": "comment"})

    def test_main_refuses_show_before_auth_when_not_tty(self):
        out = io.StringIO()
        with (mock.patch.object(rest.sys.stdin, "isatty", return_value=False),
              mock.patch.object(rest, "adc_session") as adc,
              contextlib.redirect_stderr(out)):
            self.assertEqual(rest.main(["show", ID, "--private-terminal"]), 2)
        adc.assert_not_called()

    def test_registration_dry_run_never_creates(self):
        result, calls = self.execute(["register", APP, "--enable-submissions"], [(404, None)])
        self.assertTrue(result["dryRun"])
        self.assertEqual([v for v, _, _ in calls], ["GET"])

    def test_registration_explicit_create_and_verify_only(self):
        result, calls = self.execute(["register", APP, "--apply", "--enable-submissions"],
                                     [(404, None), (200, META), (200, META)])
        self.assertEqual(result["result"], "created and re-read")
        self.assertEqual([v for v, _, _ in calls], ["GET", "POST", "GET"])
        self.assertEqual(calls[1][2]["json"], META)
        self.assertEqual(calls[1][2]["params"], {"documentId": APP})
        self.assertTrue(calls[1][1].endswith("/apps"))

    def test_existing_registration_never_overwritten(self):
        result, calls = self.execute(["register", APP, "--apply"], [(200, META)])
        self.assertEqual(result["result"], "exists; unchanged")
        self.assertEqual([v for v, _, _ in calls], ["GET"])

    def test_create_conflict_and_denial_are_safe(self):
        with self.assertRaisesRegex(rest.ApiError, "already exists"):
            self.execute(["register", APP, "--apply"], [(404, None), (409, {"secret": True})])
        with self.assertRaisesRegex(rest.ApiError, "IAM"):
            self.execute([], [(403, {"secret": True})])

    def test_only_allowlisted_app_ids_permitted(self):
        for app_id in ("edu-app-13", "edu-app-188", "settings/feedback"):
            session = FakeSession([])
            with self.assertRaises(rest.SafeError):
                rest.Firestore(session).create_app(app_id, TITLE, URL, True)
            self.assertEqual(session.calls, [])

if __name__ == "__main__":
    unittest.main()
