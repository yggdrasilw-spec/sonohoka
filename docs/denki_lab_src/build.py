#!/usr/bin/env python3
"""denki_lab.html（教材148）の再埋め込み／展開スクリプト。

構成:
  shell.html                     … トップ画面＋iframe切替の外側シェル。
                                   LAB_B64 の各要素は "__LAB_B64_0__" 等の
                                   プレースホルダになっている。
  lab1_series_parallel.html      … 直列・並列つなぎ方ラボ（埋め込み元）
  lab2_bulb.html                 … 豆電球のひみつラボ（埋め込み元）
  lab3_batterybox.html           … 電池ボックスのひみつラボ（埋め込み元）

使い方:
  python3 build.py            # 埋め込み元3ファイル＋shell.html から
                              # ../../denki_lab.html を再生成する
  python3 build.py --extract  # ../../denki_lab.html から埋め込み元と
                              # shell.html を切り出し直す（上書き注意）
  python3 build.py --check    # 再生成結果が現在の denki_lab.html と
                              # 一致するかだけ確認する（書き込まない）

編集手順: lab*.html / shell.html を直接編集 → python3 build.py →
denki_lab.html をブラウザで確認。denki_lab.html 本体は直接編集しない。
"""
import base64
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
TARGET = HERE.parent.parent / "denki_lab.html"
LABS = ["lab1_series_parallel.html", "lab2_bulb.html", "lab3_batterybox.html"]


def build() -> str:
    shell = (HERE / "shell.html").read_text(encoding="utf-8")
    for i, name in enumerate(LABS):
        raw = (HERE / name).read_bytes()
        b64 = base64.b64encode(raw).decode("ascii")
        token = f'"__LAB_B64_{i}__"'
        if token not in shell:
            raise SystemExit(f"shell.html に {token} が見つかりません")
        shell = shell.replace(token, f'"{b64}"', 1)
    return shell


def extract() -> None:
    text = TARGET.read_text(encoding="utf-8")
    blobs = re.findall(r'"([A-Za-z0-9+/=]{1000,})"', text)
    if len(blobs) != len(LABS):
        raise SystemExit(f"base64ブロックが{len(blobs)}個です（期待: {len(LABS)}個）")
    shell = text
    for i, (name, blob) in enumerate(zip(LABS, blobs)):
        (HERE / name).write_bytes(base64.b64decode(blob))
        shell = shell.replace(f'"{blob}"', f'"__LAB_B64_{i}__"', 1)
    (HERE / "shell.html").write_text(shell, encoding="utf-8")
    print(f"extracted: {', '.join(LABS)}, shell.html")


def main() -> None:
    if "--extract" in sys.argv:
        extract()
        return
    built = build()
    if "--check" in sys.argv:
        current = TARGET.read_text(encoding="utf-8")
        print("一致" if built == current else "不一致（再生成が必要）")
        sys.exit(0 if built == current else 1)
    TARGET.write_text(built, encoding="utf-8")
    print(f"wrote {TARGET} ({len(built.encode('utf-8'))} bytes)")


if __name__ == "__main__":
    main()
