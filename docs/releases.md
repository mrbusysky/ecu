# ECU maintainer release guide

The checkout stays private to npm. Only the allowlisted archive built by [the packer](../release/pack.mjs) is intended for distribution. No local release command commits, tags, pushes, publishes or merges. The [release workflow](../.github/workflows/release.yml) defaults to rehearsal for manual runs and supports opt-in automation after successful main CI.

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

Merging the draft updates the tracked version and release notes. Check the automation settings below before merging. If automatic signing is disabled, follow the manual tag and publication steps. A draft alone never creates a release.

## Automatic GitHub releases

The release PR merge is the approval point for automatic GitHub distribution. All write switches default to off. Review the [release workflow](../.github/workflows/release.yml) and [eligibility checks](../release/automatic.mjs) before enabling them. Use repository Actions variables for the switches so workflow conditions can read them before a job starts.

| Repository variable | Effect when set to `true` |
| --- | --- |
| `ECU_RELEASE_PR_ENABLED` | Main CI can create or refresh the draft release PR. Requires permission for Actions to create pull requests. |
| `ECU_AUTO_RELEASE_ENABLED` | Successful main CI for the merged bot release PR can sign a tag and publish the archive and checksums on GitHub. |
| `ECU_PUBLISH_ENABLED` | Allows the manual npm publication path after the npm setup below. |
| `ECU_AUTO_NPM_ENABLED` | Also allow npm publication after the automatic GitHub release, only with `ECU_PUBLISH_ENABLED` enabled and the `release` environment checks satisfied. |

### Configure signing before enabling automatic releases

1. Protect main, restrict tag creation for `v*` and permit the release workflow to create new tags under those rules. Create the `release-github` environment with deployment limited to main. Add a reviewer if you want a second approval. Keep the separate `release` environment for npm.
2. Register a dedicated GPG public key on the release identity's GitHub account with a matching [verified email](https://docs.github.com/en/authentication/managing-commit-signature-verification/associating-an-email-with-your-gpg-key). Use an automation-only signing key suitable for noninteractive signing. A passphrase prompt cannot be answered on the runner.
3. In `release-github`, set `ECU_TAG_SIGNING_KEY` as an environment secret containing the ASCII-armored private signing key. Set environment variables `ECU_TAG_SIGNER_FINGERPRINT` to the uppercase 40-character primary fingerprint without spaces and `ECU_TAG_SIGNER_EMAIL` to the matching email. Keep the key out of the checkout, logs and repository variables. The signing step uses a temporary GPG directory.
4. Rehearse first. Manual `rehearse` validates the build and archive without exercising the signing key, GitHub writes or npm publication. Verify signing separately before opting in. Enable automatic GitHub releases only when ready for the next eligible merge. Keep both npm switches off for GitHub-only delivery.

### From change to release

1. Merge changes through dev into main. Inspect the **ECU release plan** summary. It reports the proposed version or review reason and explains disabled draft creation. Enabling a variable alone starts no jobs. If a proposal was skipped, re-run all jobs on the current main push after configuring the switch.
2. Review the draft, the eight [allowed release paths](../release/metadata.mjs) and required checks. Keep the bot branch, generated PR title and the line identifying the source commit intact. Refresh the draft if main moves. Reviewers can then mark the PR ready and merge it.
3. After main CI passes, **ECU release** checks the [completed workflow](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run), current main SHA and [associated PR](https://docs.github.com/en/rest/commits/commits#list-pull-requests-associated-with-a-commit). It requires `github-actions[bot]` as author, the same repository, `automation/ecu-release` into `main`, the recorded first parent and exactly the expected release files. It recomputes the previous revision's recommendation. Ordinary merges and manual version choices do not qualify.
4. The release workflow rebuilds and tests a single archive across the supported platforms. After environment checks it compares the tested SHA-256 and manifest, rechecks main and CI, and creates a [signed annotated tag](https://docs.github.com/en/authentication/managing-commit-signature-verification/signing-tags) only if absent. It requires GitHub to verify the signature and commit before publishing reviewed notes, the tarball and `SHA256SUMS`. Beta and RC releases stay outside Latest.
5. Check the GitHub release and the separate npm job. GitHub-only distribution supports downloading the archive. Registry installation and update discovery require a matching npm publication. Sync the released main version back into dev before preparing the next cycle.

### Recovery and stopping automation

- If the candidate job skips, inspect the main push, release switches and PR metadata. If signing or environment access fails, resolve the cause and retry the release workflow only while the same revision is still main.
- A verified existing tag at that commit can resume. Conflicting targets, unverified signatures, unexpected bytes or changed notes stop the run. Never force-update a tag. A failed upload can leave a draft. A tag can exist before GitHub finishes verifying its signature. Check it before retrying.
- If npm fails after GitHub succeeds, the GitHub release remains public. Use manual publication below with the same reviewed tag and matching archive. Automatic runs never announce to Discord.
- Disable future writes by removing the relevant switches. Cancel pending runs separately. Removing a switch does not undo an existing release. Keep manual procedures available for channel promotions and releases prepared outside the bot PR.

## Prepare a version

1. Start with a clean feature branch based on current main. Update [Unreleased](../CHANGELOG.md) as work lands. Keep a single numeric version with optional prerelease identifiers, such as `0.2.0-beta.1` or `0.2.0-rc.1`. Build metadata is unsupported.
2. Run the commands below. Preview preparation reports the next version. The explicit write synchronizes the package, Claude Code, Codex and Antigravity manifests, the local Codex marketplace, README badge, changelog and draft notes. The [lockfile check](../quality/lockfile.ts) validates the pnpm pin and development dependencies. Version-only preparation leaves `pnpm-lock.yaml`, hooks and the icon unchanged.
3. Review `docs/releases/<version>.md` and edit it for readers. Include compatibility changes, migrations, known limits and rollback guidance. Remove stale statements from earlier previews.
4. Submit the reviewed diff through the normal PR process. Wait for CI on the exact merged main commit. For this manual path, the owner creates a signed annotated tag for that commit, pushes only that tag and verifies its signature on GitHub. A tag alone does not publish anything.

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

The packer writes `dist/ecu-<version>.tgz` and `dist/SHA256SUMS`. GitHub uses the same archive name, for example `ecu-0.2.0-beta.1.tgz`. The package inside retains its npm identity `@mrbusysky/ecu`. The lifecycle test uses isolated client homes. Use the workflow's rehearsal mode for a three-platform check. A single Ubuntu build produces the artifact used by Windows, macOS and Linux. Compare its SHA-256 digest with the one in the workflow summary before approval.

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

The weekly [health check](../.github/workflows/maintenance.yml) checks the latest stable release. In GitHub-only automation mode it compares the published checksum manifest with the GitHub asset digests. With both npm switches enabled, or in manual mode, it compares GitHub and npm archives. Before the first public release it reports that no stable version exists. Dependabot groups action updates weekly. Submission feedback is advisory and uses read-only workflow permissions. [Ownership](../.github/CODEOWNERS) covers distribution files. Review hosted results before claiming platform support.
