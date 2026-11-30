#!/usr/bin/env python3
"""Mechanical rename of legacy royal/vivid CSS variable names to Navy-based names.

Usage: python3 scripts/codemod_navy_names.py [--dry] [root ...]   (default root: src)
Prints per-name counts. Idempotent. Longest names are matched first and a name
only matches when not followed by [A-Za-z0-9_-], so prefixes never collide.
"""
import re
import sys
from pathlib import Path

MAP = [
    ("--color-royal-blue-hover", "--color-primary-hover"),
    ("--color-royal-blue", "--color-primary"),
    ("--color-vivid-blue", "--color-primary"),
    ("--color-royal", "--color-primary"),
    ("--color-vivid", "--color-primary"),
    ("--wex-grad-royal-navy", "--wex-grad-primary-navy"),
    ("--wex-royal", "--wex-primary"),
    ("--wex-vivid", "--wex-primary"),
]
PATTERN = re.compile("(" + "|".join(re.escape(a) for a, _ in MAP) + r")(?![A-Za-z0-9_-])")
LOOKUP = dict(MAP)
EXT = {".css", ".jsx", ".js", ".html", ".mjs", ".ts", ".tsx"}


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry = "--dry" in sys.argv
    counts: dict[str, int] = {}
    files = 0
    for root in args or ["src"]:
        for p in Path(root).rglob("*"):
            if not p.is_file() or p.suffix not in EXT:
                continue
            text = p.read_text(encoding="utf-8")

            def sub(m: re.Match) -> str:
                counts[m.group(1)] = counts.get(m.group(1), 0) + 1
                return LOOKUP[m.group(1)]

            new = PATTERN.sub(sub, text)
            if new != text:
                files += 1
                if not dry:
                    p.write_text(new, encoding="utf-8")
    for k, v in sorted(counts.items(), key=lambda kv: -kv[1]):
        print(f"{v:5d}  {k} -> {LOOKUP[k]}")
    print(f"files changed: {files}{' (dry)' if dry else ''}")


if __name__ == "__main__":
    main()
