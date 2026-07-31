# Contributing to NeoFlo Lens

## Git policy (non-negotiable)

This repository is graded on its **commit graph**. Preserve full history.

### Required

- **Conventional Commits** for every message: `feat(scope):`, `fix(scope):`, `test(scope):`, `docs:`, `chore:`, `refactor:`, `perf:`.
- Feature work happens on `feat/*`, `chore/*`, `test/*`, or `docs/*` branches.
- Merge into `main` with **`--no-ff`** so every integration creates a merge commit:
  ```bash
  git switch main
  git merge --no-ff feat/my-feature -m "merge: my-feature — one-line what and why"
  ```
- Leave feature branches on the remote after merge — do not delete them for review.
- Repo-level settings (already documented for contributors):
  ```bash
  git config merge.ff false
  git config pull.rebase false
  ```

### Forbidden

- `git merge --squash`
- `git rebase -i` / history rewriting of published commits
- `git push --force` (or `--force-with-lease` on `main`)
- `git commit --amend` on commits already pushed
- A single “initial commit” that contains the entire product

### Verify before opening a PR

```bash
git log --graph --oneline --all | head -60
git log --merges --oneline | wc -l
```

The graph must show parallel branch lanes converging into `main`, not a straight line.

## Development

```bash
pnpm install
cp .env.example .env
docker compose up -d
pnpm db:migrate && pnpm seed
pnpm dev
```

## Pull requests

Use the PR template. Link related ADRs when you change architecture. Keep commits focused (roughly ≤15 files each, except scaffold commits).
