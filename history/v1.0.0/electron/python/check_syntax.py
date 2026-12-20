#!/usr/bin/env python3
"""Syntax checker used by MicroPilot (reads JSON from stdin, writes JSON to stdout)."""
import sys
import json
import ast
import warnings


def main():
    try:
        raw = sys.stdin.read()
        data = json.loads(raw) if raw.strip() else {}
    except Exception:
        data = {}
    code = data.get("code", "")
    filename = data.get("filename", "main.py")
    errors = []
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            ast.parse(code, filename=filename)
    except SyntaxError as e:
        line = e.lineno or 1
        col = e.offset or 1
        end_line = getattr(e, "end_lineno", None) or line
        end_col = getattr(e, "end_offset", None) or (col + 1)
        errors.append({
            "line": line,
            "column": max(1, col),
            "endLine": end_line,
            "endColumn": max(1, end_col),
            "message": e.msg or "语法错误",
            "text": (e.text or "").rstrip("\n"),
            "severity": "error",
        })
    except (ValueError, MemoryError, RecursionError) as e:
        errors.append({
            "line": 1, "column": 1, "endLine": 1, "endColumn": 2,
            "message": str(e), "text": "", "severity": "error",
        })
    # Lint: mixed tabs and spaces in indentation
    if not errors:
        for i, line in enumerate(code.splitlines(), 1):
            stripped = line.lstrip(" \t")
            indent = line[: len(line) - len(stripped)]
            if "\t" in indent and " " in indent:
                errors.append({
                    "line": i, "column": 1, "endLine": i, "endColumn": len(indent) + 1,
                    "message": "缩进中混用了 Tab 和空格（MicroPython 对缩进敏感）",
                    "text": line.rstrip("\n"), "severity": "warning",
                })
                if len(errors) >= 10:
                    break
    print(json.dumps({"ok": not errors, "errors": errors}, ensure_ascii=False))


if __name__ == "__main__":
    main()
