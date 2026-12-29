"""The check that keeps the model server's address private, with a made-up address."""

import base64
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
HOST = "gpu-box.internal.example"
ENV = f"LLM_BASE_URL=http://{HOST}:8123/v1\nLLM_API_KEY='sk-made-up-1234'\n"


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    (tmp_path / "scripts").mkdir()
    shutil.copy(ROOT / "scripts" / "check_private.py", tmp_path / "scripts")
    shutil.copy(ROOT / ".env.example", tmp_path)
    (tmp_path / ".gitignore").write_text(".env\nlogs/\ndist/\n")
    (tmp_path / ".env").write_text(ENV)
    subprocess.run(["git", "init", "-q", str(tmp_path)], check=True)
    return tmp_path


def check(repo: Path, *arguments: str) -> tuple[int, str]:
    script = str(repo / "scripts" / "check_private.py")
    done = subprocess.run([sys.executable, script, *arguments], capture_output=True, text=True, check=False)
    output = done.stdout + done.stderr
    assert HOST not in output, "the check must never print the address"
    assert "made-up" not in output, "the check must never print the key"
    return done.returncode, output


def test_clean_folder_passes(repo: Path) -> None:
    assert check(repo)[0] == 0


@pytest.mark.parametrize(
    "content",
    [
        f"see http://{HOST}:8123/v1",
        HOST.upper(),
        f"https%3A%2F%2F{HOST}",
        *(base64.b64encode(f"{'x' * shift}{HOST}/v1".encode()).decode() for shift in range(3)),
        "key: sk-made-up-1234",
    ],
)
def test_finds_leaks_in_ignored_files(repo: Path, content: str) -> None:
    (repo / "dist").mkdir()
    (repo / "dist" / "index.js").write_text(f"first line\n{content}\n")
    code, output = check(repo)
    assert code == 1
    assert "dist/index.js:2" in output


def test_finds_leaks_that_are_only_staged(repo: Path) -> None:
    (repo / "notes.md").write_text(HOST)
    subprocess.run(["git", "-C", str(repo), "add", "notes.md"], check=True)
    (repo / "notes.md").write_text("cleaned up")
    code, output = check(repo)
    assert code == 1
    assert "notes.md (staged)" in output


def test_reads_the_commit_message(repo: Path) -> None:
    (repo / "message").write_text(f"Talk to {HOST}")
    assert check(repo, str(repo / "message"))[0] == 1


def test_refuses_a_tracked_env(repo: Path) -> None:
    subprocess.run(["git", "-C", str(repo), "add", "-f", ".env"], check=True)
    assert check(repo)[0] == 1


def test_public_and_local_addresses_are_not_private(repo: Path) -> None:
    for url in ("https://openrouter.ai/api/v1", "http://localhost:8000/v1"):
        (repo / ".env").write_text(f"LLM_BASE_URL={url}\n")
        (repo / "notes.md").write_text(url)
        assert check(repo)[0] == 0
