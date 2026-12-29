"""Fail if a private value from .env appears anywhere else in this folder.

Searches every file, including git-ignored logs and the built page, plus the exact
content staged for commit. Reports where a value was found, never the value itself.
Values from the environment are searched for as well, for keys that aren't in .env.
"""

import base64
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
SKIPPED_FOLDERS = {".git", "node_modules", ".venv"}
ONLY_NUMBERS = {".safetensors", ".f32"}  # model weights and drones, together several gigabytes
SHORTEST_KEY = 8
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "0.0.0.0"}


def read_env(path: Path) -> dict[str, str]:
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        match = re.match(r"\s*(?:export\s+)?(\w+)\s*=\s*(.*?)\s*$", line)
        if match:
            values[match[1]] = match[2].strip("'\"")
    return values


def private_values(sources: list[dict[str, str]], example: str) -> dict[str, set[str]]:
    """The address, the key and other private words. Public example values are fine."""
    found: dict[str, set[str]] = {"LLM_BASE_URL": set(), "LLM_API_KEY": set(), "LLM_PRIVATE_WORDS": set()}
    for env in sources:
        url = env.get("LLM_BASE_URL", "")
        parts = urlsplit(url if "//" in url else f"//{url}")
        if parts.hostname and parts.hostname not in LOCAL_HOSTS:
            found["LLM_BASE_URL"].add(parts.hostname)
        key = env.get("LLM_API_KEY", "")
        if len(key) >= SHORTEST_KEY:
            found["LLM_API_KEY"].add(key)
        elif key:
            print("check_private: your key is as short as an ordinary word, so it isn't searched for.")
        found["LLM_PRIVATE_WORDS"] |= {w.strip() for w in env.get("LLM_PRIVATE_WORDS", "").split(",")} - {""}
    return {name: {v for v in values if v not in example} for name, values in found.items()}


def search_pattern(value: str) -> re.Pattern[bytes]:
    """Match the value as text, UTF-16, URL-encoded or inside base64 (e.g. inline source maps)."""
    raw = value.encode()
    forms = {raw, value.encode("utf-16-le"), quote(value, safe="").encode()}
    pattern = b"(?i:" + b"|".join(re.escape(form) for form in forms) + b")"
    for shift in range(3 if len(raw) >= 8 else 0):  # a short word appears in base64 by chance
        encoded = base64.b64encode(b"\0" * shift + raw)
        core = encoded[(0, 2, 3)[shift] : len(encoded) - (0, 3, 2)[(shift + len(raw)) % 3]]
        pattern += b"|" + re.escape(core)
    return re.compile(pattern)


def all_files() -> list[Path]:
    files = []
    for folder, subfolders, names in os.walk(ROOT):
        subfolders[:] = [name for name in subfolders if name not in SKIPPED_FOLDERS]
        files += [Path(folder, name) for name in names if Path(name).suffix not in ONLY_NUMBERS]
    return [
        f for f in files if not (f.parent == ROOT and f.name.startswith(".env") and f.name != ".env.example")
    ]


def git(*arguments: str) -> bytes:
    return subprocess.run(["git", *arguments], cwd=ROOT, capture_output=True, check=True).stdout


def main(message_file: str | None) -> int:
    if git("ls-files", "--", ".env"):
        print("check_private: .env is tracked by git. Remove it with: git rm --cached .env")
        return 1
    path = ROOT / ".env"
    sources = [read_env(path) if path.exists() else {}, dict(os.environ)]
    values = private_values(sources, (ROOT / ".env.example").read_text())
    if not any(values.values()):
        print("check_private: neither .env nor the environment has a private value to search for.")
        return 0

    patterns = [(name, search_pattern(v)) for name, group in values.items() for v in group]

    contents: list[tuple[str, bytes]] = []
    if message_file:
        contents.append(("the commit message", Path(message_file).read_bytes()))
    else:
        for path in all_files():
            contents.append((str(path.relative_to(ROOT)), b"" if path.is_symlink() else path.read_bytes()))
        staged = git("diff", "--cached", "--name-only", "--diff-filter=d", "-z").decode()
        for name in filter(None, staged.split("\0")):
            contents.append((f"{name} (staged)", git("show", f":{name}")))

    leaks = 0
    for place, data in contents:
        for name, pattern in patterns:
            match = pattern.search(data) or pattern.search(place.encode())
            if match:
                leaks += 1
                line = data.count(b"\n", 0, match.start()) + 1
                shown = (
                    "the name of a file"
                    if any(p.search(place.encode()) for _, p in patterns)
                    else f"{place}:{line}"
                )
                print(f"check_private: {shown} contains the private {name}")
    if leaks:
        return 1
    print(f"check_private: searched {len(contents)} files for {len(patterns)} private values, none found.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else None))
