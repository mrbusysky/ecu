# Git and commits (ECU)

## When to commit

- **Only when the user asks.** Never commit, push, tag, rebase or force-push on your own.
- **Before a risky step** (a refactor, a mass rename, a CoreRedirect), suggest a commit as a recovery point, and wait for the answer.
- One logical change per commit. Don't mix formatting-only changes with behavior changes.

## Commit messages

Use conventional commits: `<type>: <what changed>`, in the imperative, under about 72 characters.

| Type | For |
| --- | --- |
| `feat` | A new tool, command, feature or asset type |
| `fix` | A bug fix |
| `refactor` | A change in structure with the same behavior |
| `test` | Tests only |
| `docs` | Documentation only |
| `build` | `Build.cs`, `.uplugin`, `.uproject`, build scripts |
| `chore` | Everything else, such as config or tooling |

Add a body when the reason isn't obvious: why, and anything a reviewer must know, such as CoreRedirects added or assets that need resaving.

Examples:

- `feat: add AssetAuditor texture size check`
- `fix: unregister details customization on shutdown`
- `refactor: move texture scan out of SAuditPanel`

## What never goes in git

- **Generated folders:** `Binaries/`, `Intermediate/`, `Saved/`, `DerivedDataCache/`, `.vs/`, `*.sln`, and generated project files, for the project and for every plugin. Check `.gitignore` covers them.
- **Secrets:** API keys, tokens and passwords, including in `Config/*.ini`. Per-user settings belong in `Saved/Config/`, which is ignored.
- **Large binary files without Git LFS:** `.uasset` and `.umap` files are binary. In projects that keep content in git, track them with Git LFS, and consider LFS file locking so two people don't edit the same asset.

## Before committing

Check, and tell the user about anything that fails:

- the build succeeds, and the plugin's tests pass;
- `git status` shows no generated files or secrets;
- renamed reflected code has its CoreRedirect in the same commit.
