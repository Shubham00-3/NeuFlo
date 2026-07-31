# Git workflow

This repository preserves full branch history. Reviewers grade the commit graph.

```bash
git config merge.ff false
git config pull.rebase false
```

Per feature:

```bash
git switch -c feat/<name>
# focused conventional commits
git switch main
git merge --no-ff feat/<name> -m "merge: <name> — <why>"
# do not delete the branch
```

Never squash, interactive-rebase published history, or force-push `main`.

Verify:

```bash
git log --graph --oneline --all | head -60
git log --merges --oneline
```
