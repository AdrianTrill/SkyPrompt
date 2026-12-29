"""Fail if a private value from .env appears anywhere else in this folder.

Searches every file, including git-ignored logs and the built page, plus the exact
content staged for commit. Reports where a value was found, never the value itself.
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
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "0.0.0.0"}


def read_env(path: Path) -> dict[str, str]:
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        match = re.match(r"\s*(?:export\s+)?(\w+)\s*=\s*(.*?)\s*$", line)
        if match:
            values[match[1]] = match[2].strip("'\"")
    return values


def private_values(env: dict[str, str], example: str) -> dict[str, set[str]]:
    """The address in every form it could leak, and the key. Public example values are fine."""
    url = env.get("LLM_BASE_URL", "")
    parts = urlsplit(url if "//" in url else f"//{url}")
    found: dict[str, set[str]] = {"LLM_BASE_URL": set(), "LLM_API_KEY": set()}
    if parts.hostname and parts.hostname not in LOCAL_HOSTS:
        found["LLM_BASE_URL"] = {parts.hostname}
    if len(env.get("LLM_API_KEY", "")) >= 6:
        found["LLM_API_KEY"] = {env["LLM_API_KEY"]}
    return {name: {v for v in values if v not in example} for name, values in found.items()}


def search_pattern(value: str) -> re.Pattern[bytes]:
    """Match the value as text, UTF-16, URL-encoded or inside base64 (e.g. inline source maps)."""
    raw = value.encode()
    forms = {raw, value.encode("utf-16-le"), quote(value, safe="").encode()}
    pattern = b"(?i:" + b"|".join(re.escape(form) for form in forms) + b")"
    for shift in range(3):
        encoded = base64.b64encode(b"\0" * shift + raw)
        core = encoded[(0, 2, 3)[shift] : len(encoded) - (0, 3, 2)[(shift + len(raw)) % 3]]
        pattern += b"|" + re.escape(core)
    return re.compile(pattern)


def all_files() -> list[Path]:
    files = []
    for folder, subfolders, names in os.walk(ROOT):
        subfolders[:] = [name for name in subfolders if name not in SKIPPED_FOLDERS]
        files += [Path(folder, name) for name in names if Path(folder, name) != ROOT / ".env"]
    return files


def git(*arguments: str) -> bytes:
    return subprocess.run(["git", *arguments], cwd=ROOT, capture_output=True, check=True).stdout


def main(message_file: str | None) -> int:
    if git("ls-files", "--", ".env"):
        print("check_private: .env is tracked by git. Remove it with: git rm --cached .env")
        return 1
    if not (ROOT / ".env").exists():
        print("check_private: there is no .env, so there is nothing private to search for.")
        return 0

    values = private_values(read_env(ROOT / ".env"), (ROOT / ".env.example").read_text())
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
                print(f"check_private: {place}:{line} contains the private {name}")
    if leaks:
        return 1
    print(f"check_private: searched {len(contents)} files for {len(patterns)} private values, none found.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else None))
