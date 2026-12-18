"""Publish a tested root build in one commit, without resending unchanged assets."""

import hashlib
import os
from pathlib import Path

from huggingface_hub import CommitOperationAdd, CommitOperationDelete, HfApi

REPO = "pearsonkyle/Learn-Chinese-For-Free"


def unchanged(path, remote):
    if remote is None or remote.size != path.stat().st_size:
        return False
    with path.open("rb") as stream:
        if remote.lfs:
            return hashlib.file_digest(stream, "sha256").hexdigest() == remote.lfs.sha256
        # Regular files use the Git blob ID, including the object header.
        digest = hashlib.sha1(f"blob {remote.size}\0".encode(), usedforsecurity=False)
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
        return digest.hexdigest() == remote.blob_id


def changes(root, siblings):
    old = {entry.rfilename: entry for entry in siblings}
    old.pop(".gitattributes", None)  # Managed by the Hub.
    for path in sorted(root.rglob("*")):
        name = path.relative_to(root).as_posix()
        if path.is_symlink() or path.suffix.lower() == ".gguf" or name == ".gitattributes":
            raise ValueError(f"Unexpected deployment path {name}")
        if path.is_file() and not unchanged(path, old.pop(name, None)):
            yield CommitOperationAdd(path_in_repo=name, path_or_fileobj=path)
    for name in sorted(old):
        yield CommitOperationDelete(path_in_repo=name, is_folder=False)


def main():
    root = Path("site")
    revision = os.environ["GITHUB_SHA"]
    if (root / "revision.txt").read_text().strip() != revision:
        raise SystemExit("Archive does not match the triggering revision")
    api = HfApi(token=os.environ["HF_TOKEN"])
    space = api.space_info(REPO, files_metadata=True)
    if space.private or space.sdk != "static" or not space.sha or not space.siblings:
        raise SystemExit("Expected a public static Space with a known revision")
    operations = list(changes(root, space.siblings))
    print(f"{len(operations)} file changes against {space.sha}", flush=True)
    if operations:
        api.create_commit(
            repo_id=REPO,
            repo_type="space",
            operations=operations,
            parent_commit=space.sha,
            commit_message="Mirror " + revision,
        )


if __name__ == "__main__":
    main()
