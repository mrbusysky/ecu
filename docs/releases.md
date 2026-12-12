# ECU maintainer release guide

The checkout stays private to npm. Only the allowlisted archive built by [the packer](../release/pack.mjs) is intended for distribution. No local release command commits, tags, pushes, publishes or merges. The [release workflow](../.github/workflows/release.yml) runs only by manual dispatch and defaults to rehearsal.

Follow the [contributor setup](../CONTRIBUTING.md#run-the-full-checks) and run `pnpm run verify` before release preparation. CI and release rehearsal share the [quality checks](../.github/workflows/quality.yml). The [archive job](../.github/workflows/package.yml) compares offline ECU setup previews from `npx` and `pnpm dlx` using the downloaded tarball. CI reads the pinned pnpm version from the private checkout. npm still packs and publishes the verified archive. A public ECU package is unnecessary for this check.

## Preview the next version

Run `pnpm run release:plan` in a full Git checkout. It checks the current version and reports the baseline, qualifying commit IDs, any commits needing review and a proposed version. A preview leaves the checkout unchanged.

The planner starts at `v<current>` or, before tagging, the commit that added `docs/releases/<current>.md`. With neither available, use `--since <full-commit-SHA>` locally after checking the history. The baseline must be an ancestor of HEAD with the same package version. Fetch all tags and history first. Shallow checkouts and version mismatches stop planning.

The highest impact among non-merge commits wins. For a squash merge, check the final commit message. For a regular merge, check each constituent commit. A PR title alone has no effect.

| Commit | Effect from a stable version |
| --- | --- |
| `fix:` or `perf:` | Patch |
| `feat:` | Minor |
| `!` before the colon or a `BREAKING CHANGE:` or `BREAKING-CHANGE:` footer | Major, including during 0.x |
| `docs`, `test`, `ci`, `chore`, `refactor`, `build`, `style` without breaking changes | No bump |
| Other or unrecognized messages | Review the listed commits manually before preparing a version |

The default keeps the current channel. From `0.2.0-beta.1`, a fix or feature proposes `0.2.0-beta.2`. A breaking change proposes `1.0.0-beta.1`. If a change exceeds the prerelease target, the new target starts at sequence 1. With no qualifying changes the version stays put. A maintainer can explicitly promote a prerelease even without new commits.

```sh
pnpm run release:plan
pnpm run release:plan --channel rc
pnpm run release:plan --channel stable
```

From `0.2.0-beta.1` with no new changes, the last two previews propose `0.2.0-rc.1` and `0.2.0`. Add `--write` to one reviewed command on a clean branch to prepare the files locally. This uses the same synchronization and rollback as explicit preparation below. The planner prefers curated Unreleased entries and otherwise drafts notes from commit subjects and short IDs, or records a promotion. Review these notes for accuracy before merging. Use explicit preparation for other version formats or a manual decision.

## Optional draft release PR

After successful main push checks, [CI](../.github/workflows/ci.yml) reports the plan in the Actions summary. Automatic file updates are off by default. To opt in, allow GitHub Actions to create pull requests under Settings → Actions → General and set the Actions repository variable `ECU_RELEASE_PR_ENABLED` to `true`. Remove the variable to disable future writes. Leave publication settings separate.

On a qualifying push, CI recomputes the proposal at the checked main revision, verifies metadata, runs the JavaScript tests and opens or updates one draft from `automation/ecu-release` into `main`. Reserve this branch for automation. Additional commits or unexpected files stop the update. Edit the source changelog through a normal PR so a refresh preserves your edits. If a plan requires review or has no bump, inspect any outstanding draft manually. Confirm its source revision and all required checks before merging. GitHub may require approval to run checks on a bot PR.

Merging the draft updates the tracked version and release notes. Follow the manual tag and publish steps below when ready. The draft job cannot select a different release channel, create a release tag or dispatch publication through its configured steps.

## Prepare a version

1. Start with a clean feature branch based on current main. Update [Unreleased](../CHANGELOG.md) as work lands. Keep a single numeric version with optional prerelease identifiers, such as `0.2.0-beta.1` or `0.2.0-rc.1`. Build metadata is unsupported.
2. Run the commands below. Preview preparation reports the next version. The explicit write synchronizes package and Claude versions, the README badge, changelog, draft notes and generated Codex files. Antigravity reads the source version during conversion. The [lockfile check](../quality/lockfile.ts) validates the pnpm pin and development dependencies. Version-only preparation leaves `pnpm-lock.yaml` unchanged.
3. Review `docs/releases/<version>.md` and edit it for readers. Include compatibility changes, migrations, known limits and rollback guidance. Remove stale statements from earlier previews.
4. Submit the reviewed diff through the normal PR process. Wait for CI on the exact merged main commit. The owner creates a signed annotated tag for that commit, verifies the signature on GitHub and pushes the tag manually. A tag alone does not publish anything.

```sh
pnpm run release:check
pnpm run release:prepare 0.2.0-beta.1
pnpm run release:prepare 0.2.0-beta.1 --write
pnpm run build:targets
pnpm test
pnpm run coverage
pnpm run release:pack
pnpm run release:test
```

The packer produces a scoped npm tarball and `dist/SHA256SUMS`. The lifecycle test uses isolated client homes. Use the workflow's rehearsal mode for a three-platform check. A single Ubuntu build produces the artifact used by Windows, macOS and Linux. Compare its SHA-256 digest with the one in the workflow summary before approval.

## One-time publishing setup

- Verify ownership of the npm scope `@mrbusysky`. A public lookup returning 404 cannot establish ownership. If the package does not exist, an authorized maintainer must bootstrap it using the reviewed artifact and npm's current first-publication process. Keep the first candidate on the `staged` distribution tag. Use the identical artifact when resuming.
- Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for GitHub Actions, repository `mrbusysky/ecu`, workflow filename `release.yml` and environment `release`. Allow both direct publication and distribution-tag management. The workflow uses npm 12.2.3 and Node 24.24.0. No saved npm token is required for configured trusted publishing.
- Configure GitHub's [release environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) for main with required approval. Restrict who may create release tags. Enable the repository variable `ECU_PUBLISH_ENABLED=true` only after those controls are in place. The workflow checks GitHub's verified signature and the tag target. It does not maintain a separate signer list.
- Optional announcements require the environment secret `ECU_DISCORD_WEBHOOK` and the explicit announcement checkbox. Leave this disabled unless a channel is intended to receive the message.

## Publish and recover

Run **ECU release** from main, select **publish** and provide the existing signed tag. The workflow checks the main tip, tag, version, notes and CI, then tests the archive. After approval it checks again, verifies the tested archive digest and checks npm for an existing version.

A new package uses `staged` and provenance. The job waits for matching registry integrity before promoting a stable version to `latest` or a prerelease to `next`. The GitHub release uses reviewed notes and includes the tarball and its checksums. A prerelease stays outside the stable feed.

If a run stops, inspect the failure first. Retry the same reviewed revision and tag only when the artifact matches. An existing npm version with different bytes or a conflicting release asset stops publication. Partial GitHub drafts can resume uploading missing assets. Never overwrite an existing version. A newer main tip requires reassessment. For a bad published version, stop promotion, advise users to roll back locally and prepare a corrective version. Leave optional announcements off when retrying after delivery.

## Repository maintenance

The weekly [health check](../.github/workflows/maintenance.yml) compares the stable GitHub release with the registry package and checks its archive digest. Before the first public release it reports that no stable version exists. Dependabot groups action updates weekly. Submission feedback is advisory and uses read-only workflow permissions. [Ownership](../.github/CODEOWNERS) covers distribution files. Review hosted results before claiming platform support.
