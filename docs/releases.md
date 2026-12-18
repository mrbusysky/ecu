# ECU maintainer release guide

For a normal release, merge feature PRs into `dev`, then run **Prepare ECU release**. It prepares the signed metadata PR into `dev`, waits for its checks, merges it, then opens and merges the promotion PR from `dev` into `main` the same way. Main CI tests the archive. After those checks pass, the release workflow signs the Git tag and publishes the tested archive to [GitHub Releases](https://github.com/mrbusysky/ecu/releases). Approve the `release` deployment to publish that same archive to [npm](https://www.npmjs.com/package/@mrbusysky/ecu).

For installation, see [the download guide](installation.md#install-from-a-github-release). The root package is private to npm. Only the allowlisted archive built by [the packer](../release/pack.mjs) is intended for distribution. Local planning, preparation, packaging and lifecycle tests leave Git refs and public releases unchanged. The [release workflow](../.github/workflows/release.yml) defaults to rehearsal for manual runs and supports opt-in automation after successful main CI.

Follow the [contributor setup](../CONTRIBUTING.md#run-the-full-checks) and run `pnpm run verify` before release preparation. CI and release rehearsal share the [quality checks](../.github/workflows/quality.yml). The [archive job](../.github/workflows/package.yml) compares offline ECU setup previews from `npx` and `pnpm dlx` using the downloaded tarball. CI reads the pinned pnpm version from the checkout. The packer uses npm locally even when registry publication is disabled. A public ECU package is unnecessary for this check.

## Keep GitHub and npm in sync

- Choose the [release switches](#automatic-github-releases) for the intended distribution channels. Leave the legacy `ECU_RELEASE_PR_ENABLED` disabled, including during rollout. Restrict the `release` environment to the `main` branch and require a maintainer to review each deployment.
- In the **ECU release** run, compare the signed tag and main commit with the approved promotion before approving the npm job. While approval is pending, GitHub can be one version ahead. Finish publication before merging another change into main.
- Confirm the `publish` job succeeded and `npm view @mrbusysky/ecu@latest version` matches the stable GitHub release. Use `next` for prereleases. If publication fails, [recover the same version](#publish-and-recover). Run **Distribution health** to compare stable archives on demand.
- [npm updates its README](https://docs.npmjs.com/about-package-readme-files/) when a version ships. Documentation-only merges normally wait for the next release. To publish a documentation correction sooner, use the [version override](#choose-a-pr-title) on the merge into dev and request preparation.

## Preview the next version

Run `pnpm run release:plan` in a full Git checkout. It checks the current version and reports the baseline, qualifying commit IDs, any commits needing review and a proposed version. A preview leaves the checkout unchanged.

The planner starts at `v<current>` or, before tagging, the commit that added `docs/releases/<current>.md`. With neither available, use `--since <full-commit-SHA>` locally after checking the history. The baseline must be an ancestor of HEAD with the same package version. Fetch all tags and history first. Shallow checkouts and version mismatches stop planning.

The version in [package.json](../package.json) is the source for the planner and the distribution archive. Release preparation updates it together with the Claude, Codex and Antigravity manifests, the local marketplace, README badge and download examples, changelog and release notes. A preview never changes the version.

## Choose a PR title

Use the Conventional Commit title on the PR **into dev**. The title check previews that title alone. After merge, the planner follows the first parent of dev and takes the largest impact since the baseline. With GitHub’s default merge message, it reads the PR title below the merge header. With a squash merge, it reads the final subject. Keep the title in that message. Direct or rebased commits count individually. The generated PR into main carries the reviewed version. Leave its title unchanged.

| Merged title or footer | Before 1.0 | From 1.0 onward |
| --- | --- | --- |
| `fix:` or `perf:` | Patch | Patch |
| `feat:` | Minor | Minor |
| `feat!:`, `fix(cli)!:`, `BREAKING CHANGE:` or `BREAKING-CHANGE:` | Minor | Major |
| `docs`, `test`, `ci`, `chore`, `refactor`, `build` or `style` without breaking changes | No bump | No bump |
| Unrecognized message | Manual review | Manual review |

A fix and a feature in the same batch produce one minor release proposal. A qualifying change on a 0.x prerelease advances the numeric version and drops the suffix by default. After 1.0, a prerelease stays on its channel by default.

To deliberately select a version such as `1.0.0`, put a single `Release-As: 1.0.0` footer after a blank line at the end of the final merge or squash message. A PR description alone may be discarded by GitHub. Check the resulting proposal before approval. The override must be a newer regular version. Malformed or multiple requests stop planning, and unclassified commits still require review.

### Local channel previews

Use `--channel beta` or `--channel rc` to preview an explicit prerelease. A maintainer can also promote a prerelease without new commits.

```sh
pnpm run release:plan
pnpm run release:plan --channel rc
pnpm run release:plan --channel stable
```

With a regular version and no qualifying changes, these previews propose no release. With an existing prerelease, `--channel stable` can promote it to its numeric version without new commits. Add `--write` to one reviewed command on a clean branch to prepare the files locally. This uses the same synchronization and rollback as explicit preparation below. The planner prefers curated Unreleased entries and otherwise drafts notes from commit subjects and short IDs, or records a promotion. Review these notes for accuracy before merging. Use explicit preparation for other version formats or a manual decision.

## Promote dev and approve a release

Merge each contributor PR into `dev`. Promote the batch to `main` in one human-reviewed PR. Contributor and generated release PRs run the full quality, platform and package checks.

On each `dev` push, [CI](../.github/workflows/ci.yml) identifies the merged PR. Ordinary merges show a **Preview only** recommendation with the full dev SHA. New commits, reruns and `Release-As` footers never write release files or refresh proposals. A return from `main` normally skips planning. A [verified maintenance sync](#check-generator-compatibility-before-a-release) may preview a pending release. If GitHub cannot identify the merge, wait for it to appear and retry CI while the commit is still current.

- **Release recommended.** Wait until the batch is ready. The repository owner can [request release preparation](#request-release-preparation). Only merging the resulting signed metadata PR advances the version on dev. The same request then verifies the signed tree and opens or reuses the matching `dev` → `main` PR.
- **No bump.** Maintenance can wait for the next feature. To promote it independently, use a normal `dev` to `main` PR and bring main back into dev afterwards. This path never signs a release. The required title check blocks a hand-made `dev` to `main` PR while dev holds a prepared version or proposes a release.
- **Manual review.** If a commit is unclassified, the planner reports its SHA and stops. Resolve the history or follow the manual release path. Never merge an old proposal when the source has advanced.

Enable **Allow GitHub Actions to create and approve pull requests** in Settings → Actions → General, allow merge commits, and enable the repository variables below. GitHub Actions signs the release commit. The [sync app](#optional-automatic-sync-into-dev) opens both bot PRs, so their checks start without approval. GitHub Actions approves each one only after its own checks pass and a fresh verification, then the app merges the exact reviewed head. Without the app, the request stops after opening the metadata PR and GitHub may require approval to run its workflows. Reserve `automation/ecu-release` and the temporary `automation/prepare-<run>-<attempt>` refs for the bot. The writer checks the previous ref before updating it. Concurrent edits stop the update.

### Request release preparation

1. Verify the [manual switch](#automatic-github-releases) is enabled and the workflow is deployed on protected `main`. Wait for the merged PR checks and successful CI on both current branch tips.
2. In **Actions → [Prepare ECU release](../.github/workflows/replan.yml) → Run workflow**, select `main` and run it. Leave `dev_sha` empty to release the current dev tip, or paste a full SHA from **Check dev push** to pin it. The request pins the SHA once and checks it against dev before any write. Only the repository owner can start a valid request. Submit a fresh request for a retry.
3. The [trusted workflow](../release/replan.mjs) checks the request, history, CI, published baseline, unused target and npm state when enabled. It computes the version from the selected history. With no qualifying change it exits without creating a PR. Unclassified commits require review.
4. The [release driver](../release/drive.mjs) waits up to 25 minutes for each PR’s checks, then verifies it again, approves it and merges it. A failed or cancelled check, a moved branch or a changed PR stops before the merge and leaves the PR open. Fix the cause, then run the request again. It reuses an identical verified proposal, and after the metadata PR merged it continues with the `dev` → `main` PR. A changed source or conflicting proposal stops the request.

**First rollout.** Keep both preparation switches off until the reviewed workflow reaches `main`. A maintenance promotion exposes the entire dev batch on main at the existing version. Review that consequence before choosing it. Alternatively use [manual preparation](#prepare-a-version) for the first versioned promotion. After green main CI and the return sync, verify the workflow on main and enable only `ECU_MANUAL_RELEASE_PR_ENABLED` for preparation. Enabling it starts no jobs.

### Branch protections

Both branches require a PR, resolved conversations and the required GitHub Actions checks. The separate review rule requires one approval and dismisses stale approvals. Repository admins can bypass that review rule on a PR. The other protections still apply. Review workflow changes carefully, including the [required title job](../.github/workflows/submissions.yml). It also checks the source of PRs into `main`. Only this repository’s `dev` branch qualifies, including for bot PRs. A branch named `dev` in a fork goes through the normal contributor process.

### Reuse verified CI

CI cancels superseded runs for the same PR. Other PRs and branch pushes run independently. Submission feedback checks the title and template on opening, editing, reopening and new commits. Marking a draft ready keeps the existing results.

On full CI runs, **distribution / lifecycle (macos-latest)** uses one Mac for the Node 22 suite, Node 24 suite and installed archive check. Open that job for the test logs. The two required macOS **Tests** checks run on lightweight Linux runners and verify the commit SHA reported by each successful Mac suite. A missing or mismatched result fails the check. If the Mac never comes online, use **Re-run failed jobs** once GitHub marks the attempt failed. Verified main pushes and manual release checks still test the archive on macOS.

Each **Release check** entry identifies the triggering CI run, attempt, event, branch and result. Failed attempts and PRs with `main` as the source can produce skipped entries. Only successful CI for a push to the current `main` can start the automatic release jobs.

The [CI verifier](../quality/sync.mjs) reads GitHub's run and job records. Each platform test records the PR and the exact merge commit it checked out. The verifier compares both merge parents and the Git tree, including file modes. Missing records, changed files, moved branches, incomplete checks or API failures select full CI.

- **Retried runs.** **Re-run failed jobs** copies passing jobs into the new attempt without their steps. The verifier reads each copied job from the earlier attempt of the same run and commit where it actually ran.
- **Dev to main.** A promotion PR can reuse full checks from the PR merged at the tip of `dev` when it includes current `main` and the proposed merge has the same files. The verifier runs from protected `main`. Required platform checks still appear, and submission checks and human review still apply.
- **After the main merge.** CI verifies the merged PR again. If the PR reused checks, CI traces them back to the original full run. An exact match skips repeated quality checks and unit tests. Main always builds its own archive, verifies the checksum and tests installation on all three platforms. Only that main run supplies the archive for automatic publication.
- **Missing evidence.** CI runs the full checks when it cannot verify the tested merge revision.

### Keep dev current

For a same-repository `main` → `dev` sync, the verifier confirms both branch tips, the proposed merge's parents and Git tree, and successful main CI for that exact commit. The merge must match tested main or preserve the exact tree of a newer dev merge with independently verified full PR checks. Otherwise CI runs in full. A verified sync keeps the required platform check names with short Linux jobs and skips rebuilding the archive. Title and template checks still run. Different branch trees always require human review.

Before approving a promotion, check that `dev` contains the latest `main` commit. After successful main CI for maintenance or GitHub publication for a release, [sync-dev](../release/branches.mjs) opens or reuses a `main` → `dev` PR when release automation is enabled and dev is missing commits. Approve workflows if prompted. Check both revisions and any conflicts, then use **Create a merge commit** to preserve ancestry, even when file contents match. If automation is off or no PR appears, open that comparison manually. Never push directly to either branch. The writer checks commit ancestry and runs code from main against the dev checkout. Land compatible generation support on main before relying on a change to how the eight release files are produced.

### Check generator compatibility before a release

The signed metadata job runs code from protected `main` against files from `dev`. A passing feature PR tests its own converter. Before merging changes to skill wording and conversion rules, also run the trusted metadata check against a separate clean candidate checkout. From the trusted checkout, replace the path below with the candidate directory.

```sh
node --input-type=module -e "import { check } from './release/metadata.mjs'; import path from 'node:path'; console.log(check(path.resolve(process.argv[1])))" "../candidate"
```

If the writer reports an unmatched override, compare the trusted converter with the candidate skill. Repeating the same job with unchanged inputs will fail again. Keep metadata checks limited to the versioned files. The candidate's quality and packaging checks still convert the full skills. Never load candidate scripts into the privileged writer.

If the writer itself needs an update, review the full `dev` to `main` diff before a maintenance promotion. That promotion makes every included change available on main before a version bump. Use **Create a merge commit** for the promotion and the return sync. Keep the sync title as `chore: sync main back into dev`.

After the sync, [recovery](../release/recovery.mjs) verifies the two merged PRs, their parents, identical file trees, unchanged version, current branch tips and successful CI on the exact main revision. CI previews the pending batch only when the earlier dev commits already qualify for a release and the sync contributes no version change or override. A published release sync stays idle. A maintenance preview still needs an explicit preparation request.

### Optional automatic sync into dev

The [sync job](../release/sync.mjs) considers only a new `main` → `dev` PR opened by its private GitHub App. A human still reviews each promotion into `main`. Automatic review always requires identical Git trees on both branches and zero changed files.

- **Maintenance.** A successful main CI run starts the sync without requesting publication.
- **Published release.** The [release check](../release/automatic.mjs) verifies both PRs and reproduces all eight generated files from the pre-release dev revision using the signed metadata commit’s UTC date. Contents, paths and file modes must match. GitHub publication must succeed and dev must still point to the reviewed metadata merge.

In both cases the proposed merge must match tested main. CI and Submission feedback must succeed for the current PR revisions. GitHub Actions then reviews that commit. The App rechecks eligibility before requesting an immediate merge under normal branch protection. The dev push checks separately whether a maintenance promotion left a release pending.

Keep the App installed only on ECU, with Contents and Pull requests read/write, required Metadata read and no branch bypass. In the main-only `ecu-sync` environment, set variable `ECU_SYNC_CLIENT_ID` and secret `ECU_SYNC_PRIVATE_KEY`. Enable GitHub Actions PR creation and approval. Remove the client ID to return to manual syncs on subsequent runs.

Existing PRs, unexpected changes, conflicts, missing evidence and unsuccessful checks require manual review. If the App token is unavailable, the workflow uses the existing manual PR path. Release signing and npm approval stay separate.

## Automatic GitHub releases

The GitHub release title and signed tag message match the tag (`vX.Y.Z` for a stable release). The publisher omits the standalone document title from the release body.

The promotion PR merge is the approval point for automatic GitHub distribution. All write switches default to off. Review the [release workflow](../.github/workflows/release.yml) and [eligibility checks](../release/automatic.mjs) before enabling them. Use repository Actions variables for the switches so workflow conditions can read them before a job starts.

| Repository variable | Effect when set to `true` |
| --- | --- |
| `ECU_MANUAL_RELEASE_PR_ENABLED` | Permit owner-requested preparation into dev and promotion after the exact signed metadata merge. Requires permission for Actions to create pull requests. |
| `ECU_AUTO_RELEASE_ENABLED` | Successful main CI for the merged bot promotion can sign a tag and publish the archive and checksums on GitHub. |
| `ECU_PUBLISH_ENABLED` | Allows the manual npm publication path after the npm setup below. |
| `ECU_AUTO_NPM_ENABLED` | Also allow npm publication after the automatic GitHub release, only with `ECU_PUBLISH_ENABLED` enabled and the `release` environment checks satisfied. |

### Configure signing before enabling automatic releases

1. Protect main, restrict tag creation for `v*` and permit the release workflow to create new tags under those rules. Create the `release-github` environment with deployment limited to main. Add a reviewer if you want a second approval. Keep the separate `release` environment for npm.
2. Register a dedicated GPG public key on the release identity's GitHub account with a matching [verified email](https://docs.github.com/en/authentication/managing-commit-signature-verification/associating-an-email-with-your-gpg-key). Use an automation-only signing key suitable for noninteractive signing. A passphrase prompt cannot be answered on the runner.
3. In `release-github`, set `ECU_TAG_SIGNING_KEY` as an environment secret containing the ASCII-armored private signing key. Set environment variables `ECU_TAG_SIGNER_FINGERPRINT` to the uppercase 40-character primary fingerprint without spaces and `ECU_TAG_SIGNER_EMAIL` to the matching email. Keep the key out of the checkout, logs and repository variables. The signing step uses a temporary GPG directory.
4. Rehearse first. Manual `rehearse` validates the build and archive without exercising the signing key, GitHub writes or npm publication. Verify signing separately before opting in. Enable automatic GitHub releases only when ready for the next eligible merge. Keep both npm switches off for GitHub-only delivery.

### From change to release

1. Check the **ECU release plan** on the dev push. When ready, [request preparation](#request-release-preparation).
2. The request merges the signed metadata PR into dev and then the dev to main PR, each with **Create a merge commit** after its checks pass. Only the eight [release paths](../release/metadata.mjs) may change. Squash and rebase would lose the required parents. Keep dev stable until publication. If dev moves, the request stops before merging. Review the new history before retrying.
3. Successful main CI triggers [the release gate](../release/automatic.mjs). It checks the exact run, main tip, both merged bot PRs, recorded branch revisions, bot signature, final tree, release paths, version recommendation and notes. If it moves independently, reconcile main into dev and inspect the release before retrying.
4. The signing job downloads the archive from that main run. The hash in its artifact name, the downloaded bytes and `SHA256SUMS` must agree. Missing, expired or ambiguous artifacts stop publication. The job verifies the signed tag with GitHub and publishes the reviewed notes, tarball and checksum file. Beta and RC releases stay outside Latest.
5. After GitHub publication, confirm the [sync PR](#keep-dev-current) merged or review it manually before the next promotion. npm remains a separately gated job. Check its result independently.

### Recovery and stopping automation

- To stop preparation, turn off `ECU_MANUAL_RELEASE_PR_ENABLED`, leave the legacy switch off and inspect any active run. Check for a signed proposal or temporary ref before retrying. Do not delete an unknown ref.
- If either branch moves, review and close any stale metadata PR. Check current CI and issue a fresh request for the new dev SHA. Use the same process after a verified maintenance sync or a [history repair](#keep-dev-current). An interrupted request can reuse a verified identical commit.
- If the release check reports a **Pending manual release**, follow [Recover a skipped manual release](#recover-a-skipped-manual-release).
- If metadata already merged into dev, run the request again to finish promotion, or verify that the version is unpublished everywhere and review a PR reversing just its eight files. Do not roll back a published version.
- If the candidate job skips, inspect the main push, release switches and PR metadata. If a CI artifact expired, rerun main CI on the same tip to rebuild and retest it. If signing or environment access fails, resolve the cause and retry the release workflow only while the same revision is still main.
- A verified existing tag at that commit can resume. Conflicting targets, unverified signatures, unexpected bytes or changed notes stop the run. Never force-update a tag. A failed upload can leave a draft. A tag can exist before GitHub finishes verifying its signature. Check it before retrying.
- If npm fails after GitHub succeeds, the GitHub release remains public. Use manual publication below with the same reviewed tag and matching archive. Automatic runs never announce to Discord.
- Disable future writes by removing the relevant switches. Cancel pending runs separately. Removing a switch does not undo an existing release. Keep manual procedures available for channel promotions and releases prepared outside the bot PR.

### Recover a skipped manual release

Automatic publication only accepts a version prepared by the release bot. A version prepared by hand can reach main with green CI and stay unpublished. The release check then reports a **Pending manual release**. First confirm that the version has no Git tag, GitHub release or npm version. Then choose one route.

**Sign it yourself.** Create the signed tag as described in [Prepare a version](#prepare-a-version), then use [manual publication](#publish-and-recover).

**Let the bot prepare it again.** This needs no local signing key. Main returns to the previous version for a short time.

1. Open a PR into dev that reverses only the eight version files. Use a title such as `chore: reopen the 0.6.0 batch`. The finished features stay under Unreleased.
2. Promote dev to main with a merge commit. Wait for main CI and the return sync.
3. Merge one more reviewed PR into dev. The preparation request refuses a dev tip that is the return sync itself. Use this PR to edit the Unreleased notes, because the bot builds the release notes from them.
4. Enable `ECU_MANUAL_RELEASE_PR_ENABLED` and [request preparation](#request-release-preparation) for the new dev commit. Then follow the normal release steps.

## Prepare a version

Use this manual path only for an explicitly chosen version. The owner-requested workflow normally prepares these files. Replace `VERSION` in both commands with the same reviewed target version.

1. Start with a clean feature branch based on current dev. Update [Unreleased](../CHANGELOG.md) as work lands. Use a numeric version (`X.Y.Z`) with an optional prerelease suffix. Build metadata is unsupported.
2. Run the commands below. Preview preparation reports the next version. The explicit write synchronizes the package, Claude Code, Codex and Antigravity manifests, the local Codex marketplace, README badge, changelog and draft notes. The [lockfile check](../quality/lockfile.ts) validates the pnpm pin and development dependencies. Version-only preparation leaves `pnpm-lock.yaml`, hooks and the icon unchanged.
3. Review `docs/releases/<version>.md` and edit it for readers. Include compatibility changes, migrations, known limits and rollback guidance. Remove stale statements from earlier previews.
4. Submit the reviewed diff to dev, then promote dev to main. Wait for CI on the exact merged main commit. For this manual path, the owner creates a signed annotated tag for that commit, pushes only that tag and verifies its signature on GitHub. A tag alone does not publish anything.

```sh
pnpm run release:check
pnpm run release:prepare VERSION
pnpm run release:prepare VERSION --write
pnpm run build:targets
pnpm run verify
```

The packer writes `dist/ecu-<version>.tgz` and `dist/SHA256SUMS`. GitHub uses the same archive name. The package inside retains its npm identity `@mrbusysky/ecu`. The lifecycle test uses isolated client homes. Use the workflow's rehearsal mode for a three-platform check. A single Ubuntu build produces the artifact used by Windows, macOS and Linux. Compare its SHA-256 digest with the one in the workflow summary before approval.

## One-time publishing setup

- Verify ownership of the npm scope `@mrbusysky`. A public lookup returning 404 cannot establish ownership. If the package does not exist, an authorized maintainer must bootstrap it using the reviewed artifact and npm's current first-publication process. Keep the first candidate on the `staged` distribution tag. Use the identical artifact when resuming.
- Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for GitHub Actions, repository `mrbusysky/ecu`, workflow filename `release.yml` and environment `release`. Allow both direct publication and distribution-tag management. The workflow uses npm 12.2.3 and Node 24.24.0. No saved npm token is required for configured trusted publishing.
- Configure GitHub's [release environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) for main with required approval. Restrict who may create release tags. Enable the repository variable `ECU_PUBLISH_ENABLED=true` only after those controls are in place. The workflow checks GitHub's verified signature and the tag target. It does not maintain a separate signer list.
- Optional announcements require the environment secret `ECU_DISCORD_WEBHOOK` and the explicit announcement checkbox. Leave this disabled unless a channel is intended to receive the message.

## Publish and recover

The manual **publish** path includes npm. Use it only when registry publication is intended and configured. For a manual check without publication, select **rehearse**. To publish, run **ECU release** from main, select **publish** and provide the existing signed tag. The workflow checks the main tip, tag, version, notes and CI, then tests the archive. After approval it checks again, verifies the tested archive digest and checks npm for an existing version.

A new package uses `staged` and provenance. The job waits for matching registry integrity before promoting a stable version to `latest` or a prerelease to `next`. The GitHub release uses reviewed notes and includes the tarball and its checksums. A prerelease stays outside the stable feed.

If a run stops, inspect the failure first. Retry the same reviewed revision and tag only when the artifact matches. An existing npm version with different bytes or a conflicting release asset stops publication. Partial GitHub drafts can resume uploading missing assets. Never overwrite an existing version. A newer main tip requires reassessment. For a bad published version, stop promotion, advise users to roll back locally and prepare a corrective version. Leave optional announcements off when retrying after delivery.

## Repository maintenance

The weekly [health check](../.github/workflows/maintenance.yml) checks the latest stable release. In GitHub-only automation mode it compares the published checksum manifest with the GitHub asset digests. With both npm switches enabled, or in manual mode, it compares GitHub and npm archives. Before the first public release it reports that no stable version exists. Dependabot groups action updates weekly. The PR title check fails on invalid titles. Missing template sections produce warnings. Both checks use read-only workflow permissions. [Ownership](../.github/CODEOWNERS) covers distribution files. Review hosted results before claiming platform support.
