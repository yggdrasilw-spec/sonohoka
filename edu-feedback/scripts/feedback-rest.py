#!/usr/bin/env python3
"""Minimal Google OAuth/Firestore REST client for the dedicated feedback project."""
import argparse
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
from uuid import UUID
import unicodedata

PROJECT = "edu-feedback-yggdrasil"
BASE = f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents"
SCOPE = "https://www.googleapis.com/auth/datastore"
ALLOWED_IDS = tuple(f"edu-app-{i}" for i in range(173, 188))
REGISTRY = Path(__file__).resolve().parents[1] / "registry" / "apps.json"
LIST_FIELDS = ("appId", "status", "createdAt")
API_MESSAGES = {
    401: "Google OAuth authentication was not accepted.",
    403: "The signed-in Google account does not have the required Google Cloud IAM permission.",
    404: "The requested Firestore record or database was not found.",
    409: "The document already exists; nothing was overwritten.",
    429: "Firestore returned a quota/rate error; no automatic retry.",
}


class SafeError(Exception):
    """Error safe to print, without API payloads or credentials."""


class ApiError(SafeError):
    def __init__(self, status):
        self.status = status
        super().__init__(f"Firestore HTTP {status}: {API_MESSAGES.get(status, 'request failed')}")

class Firestore:
    def __init__(self, session):
        self.session = session

    def _request(self, method, suffix, **kwargs):
        response = self.session.request(method, BASE + suffix, timeout=15,
                                        allow_redirects=False, **kwargs)
        if response.status_code != 200:
            raise ApiError(response.status_code)
        return response.json()

    def app(self, app_id):
        if app_id not in ALLOWED_IDS:
            raise SafeError("Invalid app ID for this operation.")
        try:
            return self._request("GET", "/apps/" + app_id)
        except ApiError as error:
            if error.status == 404:
                return None
            raise

    def create_app(self, app_id, name, url, accepting):
        if app_id not in ALLOWED_IDS:
            raise SafeError("Invalid app ID for this operation.")
        return self._request("POST", "/apps", params={"documentId": app_id},
                             json={"fields": {"name": {"stringValue": name},
                                              "url": {"stringValue": url},
                                              "accepting": {"booleanValue": accepting}}})

    def feedback_list(self, limit):
        if not 1 <= limit <= 50:
            raise SafeError("The list limit must be between 1 and 50.")
        return self._request("POST", ":runQuery", json={"structuredQuery": {
            "from": [{"collectionId": "feedback"}],
            "select": {"fields": [{"fieldPath": field} for field in LIST_FIELDS]},
            "orderBy": [{"field": {"fieldPath": "createdAt"}, "direction": "DESCENDING"}],
            "limit": limit,
        }})

    def feedback_text(self, feedback_id):
        if not valid_id(feedback_id):
            raise SafeError("Expected a lowercase version 4 submission UUID.")
        return self._request("GET", "/feedback/" + feedback_id,
                             params={"mask.fieldPaths": "comment"})


def valid_id(s):
    try:
        return str(UUID(s)) == s and UUID(s).version == 4
    except (ValueError, TypeError, AttributeError):
        return False


def safe_name(s):
    return isinstance(s, str) and 1 <= len(s) <= 160 and not any(
        unicodedata.category(c).startswith("C") for c in s)


def registry(path=REGISTRY):
    rows = json.loads(path.read_text(encoding="utf-8"))
    by_id = {}
    for row in rows:
        app_id = row.get("appId")
        if app_id not in ALLOWED_IDS:
            continue
        name, url = row.get("name"), row.get("url")
        if not safe_name(name) or not isinstance(url, str):
            raise SafeError("The checked-in registration metadata is invalid.")
        parsed = urlsplit(url)
        if (app_id in by_id or row.get("repository") != "sonohoka" or
                row.get("integration") != "staged" or row.get("regression") != "passed" or
                not re.fullmatch(r"https://yggdrasilw-spec\.github\.io/sonohoka/[A-Za-z0-9_./-]+", url)
                or ".." in parsed.path.split("/") or len(url) > 300):
            raise SafeError("The checked-in registration metadata is invalid.")
        by_id[app_id] = (name, url)
    if set(by_id) != set(ALLOWED_IDS):
        raise SafeError("The checked-in registry does not yet contain every allowed app.")
    return by_id


def adc_session():
    try:
        import google.auth
        from google.auth.transport.requests import AuthorizedSession
        from google.oauth2.credentials import Credentials
    except ImportError:
        raise SafeError('Install Google auth locally: python -m pip install "google-auth[requests]".') from None
    try:
        credentials, _ = google.auth.default(scopes=[SCOPE], quota_project_id=PROJECT)
    except google.auth.exceptions.DefaultCredentialsError:
        raise SafeError("No usable Google ADC: run gcloud auth application-default login on the device.") from None
    if not isinstance(credentials, Credentials):
        raise SafeError("This helper accepts only Google user ADC; service account keys are not supported.")
    return AuthorizedSession(credentials, max_refresh_attempts=1)


def printable_text(text):
    return "".join(c if c in "\n\t" or not unicodedata.category(c).startswith("C")
                   else "\N{REPLACEMENT CHARACTER}" for c in text)


def text_field(doc, field):
    value = doc.get("fields", {}).get(field, {})
    return value.get("stringValue") or value.get("timestampValue")


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="cmd")
    sub.add_parser("check", help="Read only: list missing/registered app IDs (default).")
    lst = sub.add_parser("list", help="Read only: list metadata; never fetch feedback body or UID.")
    lst.add_argument("--limit", type=int, choices=range(1, 51), default=20, metavar="1..50")
    body = sub.add_parser("show", help="Read one feedback body in an interactive private local terminal.")
    body.add_argument("submission_id")
    body.add_argument("--private-terminal", action="store_true")
    reg = sub.add_parser("register", help="Plan one new registration; use --apply to create it.")
    reg.add_argument("app_id", choices=ALLOWED_IDS)
    reg.add_argument("--apply", action="store_true")
    reg.add_argument("--enable-submissions", action="store_true",
                     help="New document only: set accepting=true (default false). Does not alter global setting.")
    return p


def execute(args, api, local_output, registry_loader=registry):
    cmd = args.cmd or "check"
    if cmd == "check":
        out = []
        for app_id in ALLOWED_IDS:
            doc = api.app(app_id)
            accepting = (doc or {}).get("fields", {}).get("accepting", {}).get("booleanValue")
            out.append({"appId": app_id, "registered": doc is not None, "accepting": accepting})
        return out
    if cmd == "list":
        out = []
        for result in api.feedback_list(args.limit):
            doc = result.get("document")
            if not doc:
                continue
            feedback_id = doc["name"].rsplit("/", 1)[-1]
            if valid_id(feedback_id):
                out.append({"id": feedback_id, **{k: text_field(doc, k) for k in LIST_FIELDS}})
        return out
    if cmd == "show":
        if not (args.private_terminal and local_output and valid_id(args.submission_id)):
            raise SafeError("Use show <submission UUID> --private-terminal on your own interactive device. No pipes or captured output.")
        body = text_field(api.feedback_text(args.submission_id), "comment")
        if not isinstance(body, str):
            raise SafeError("This submission has no feedback text.")
        return printable_text(body)
    name, url = registry_loader()[args.app_id]
    result = {"appId": args.app_id, "name": name, "url": url,
              "accepting": args.enable_submissions, "dryRun": not args.apply}
    if api.app(args.app_id) is not None:
        return {**result, "result": "exists; unchanged"}
    if not args.apply:
        return {**result, "result": "missing; would create"}
    api.create_app(args.app_id, name, url, args.enable_submissions)
    doc = api.app(args.app_id)
    verified = (doc is not None and text_field(doc, "name") == name
                and text_field(doc, "url") == url and doc.get("fields", {}).get(
                    "accepting", {}).get("booleanValue") is args.enable_submissions)
    if not verified:
        raise SafeError("Creation responded, but verification failed; use check before any further action.")
    return {**result, "result": "created and re-read"}


def main(argv=None):
    args = parser().parse_args(argv)
    local_output = sys.stdin.isatty() and sys.stdout.isatty()
    if args.cmd == "show" and not (args.private_terminal and local_output
                                    and valid_id(args.submission_id)):
        print("Use show <submission UUID> --private-terminal on your own interactive device.", file=sys.stderr)
        return 2
    try:
        with adc_session() as session:
            result = execute(args, Firestore(session), local_output)
        print(result if isinstance(result, str) else json.dumps(result, ensure_ascii=True, indent=2))
        return 0
    except SafeError as error:
        print(error, file=sys.stderr)
    except Exception:
        print("Request failed; nothing sensitive was printed. Verify with check before retrying a registration.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
