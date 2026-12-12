# ECU maintainer release guide

The checkout stays private to npm. Only the allowlisted archive built by [the packer](../release/pack.mjs) is intended for distribution. No local release command commits, tags, pushes, publishes or merges. The [release workflow](../.github/workflows/release.yml) runs only by manual dispatch and defaults to rehearsal.

Follow the [contributor setup](../CONTRIBUTING.md#run-the-full-checks) and run `pnpm run verify` before release preparation. CI and release rehearsal share the [quality checks](../.github/workflows/quality.yml). The [archive job](../.github/workflows/package.yml) compares offline ECU setup previews from `npx` and `pnpm dlx` using the downloaded tarball. CI reads the pinned pnpm version from the private checkout. npm still packs and publishes the verified archive. A public ECU package is unnecessary for this check.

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
