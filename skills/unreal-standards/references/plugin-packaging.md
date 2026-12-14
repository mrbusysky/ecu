# Isolated UE 5.9 plugin packaging

Use this check when packaging a trusted plugin independently. Routine editor rebuilds, project clean and game packaging are separate operations. Native build rules can run code. Review them and any dependency before execution.

## Preview

```sh
node "${ECU_ROOT}/scripts/package-plugin.mjs" --plugin "<Plugin.uplugin>" --engine "<UE root>" --output "<new external folder>"
```

- Choose a new folder under an existing private parent outside the engine, project, plugin and dependency trees. Keep the path short. Avoid aliases, links and shared writable folders.
- The engine root contains `Engine/Build/Build.version`. For a project plugin, omit `--engine` to use normal engine discovery. The nearest host project supplies its association. Use `--project "<Host.uproject>"` for an explicit association. A standalone plugin can use `--engine` or `UE_ENGINE_DIR` without a project.
- The native host selects Win64, Mac or Linux. Optional `--platform` must match it. Review the preview's resolved engine, paths, input hashes and expected targets.
- Repeat `--dependency "<Dependency.uplugin>"` for approved dependencies outside `Engine/Plugins`, including transitive dependencies. These are inputs for the temporary host. Package and test each required deliverable separately.
- Check the intended `Version` and `VersionName` before building. This workflow leaves the original metadata alone.

## Binary-only distribution

For a trusted native plugin, add `--binary-only` to **both** preview and execution. Omit it to keep the normal package with source.

```sh
node "${ECU_ROOT}/scripts/package-plugin.mjs" --plugin "<Plugin.uplugin>" --project "<Host.uproject>" --output "<new external folder>" --binary-only
```

Review the listed rules, Windows import libraries and targets. Use a separate output per engine build, platform and architecture. Each declared module needs a matching product. Use the standard layout `Source/<Module>/<Module>.Build.cs` with a single conventional constructor. Keep implementation in `Private/` and API headers under `Public/` or `Classes/`. If a required config file is absent from UAT output, check `Config/FilterPlugin.ini` before retrying. Stop on unsupported layouts or ambiguous rules.

The helper validates the full source package first. It sets `bUsePrecompiled = true` in the distributed module rules, omits private implementation files, generated C++ implementations and debug PDBs, and checks the remaining products again. It checks direct public includes for private dependencies and verifies referenced UnrealHeaderTool headers for each eligible target. Ship the entire verified folder. Keep both `Source/` and `Intermediate/`. They can contain public headers, module rules, generated headers, import libraries, precompiled manifests and the objects needed to link games. Never clean a binary distribution as if it were a source plugin.

Binary-only distribution still exposes the shipped rules, headers, inline code, shader files and any custom resources. Inspect those files for sensitive information. Supply dependencies separately. Build a fresh C++ consumer that calls a public API where available, run editor automation, and link applicable Development and Shipping game targets. Verify that the consumer uses the packaged modules without compiling plugin source.

## Execute only on request

Save and close the editor with permission. From an external terminal, append `--execute` to the reviewed command. Avoid administrator privileges. Stop if editor or build activity is uncertain.

The helper uses the selected engine's RunUAT wrapper and BuildPlugin. UE 5.9 can empty the package path and create `Config/FilterPlugin.ini` at the input. The helper gives UAT only staged plugin copies and a fresh internal package path. It preserves existing custom filters, compares input hashes, checks the result, copies it exclusively to the requested folder and removes its own scratch workspace. It writes no project handoff or duplicate logs.

A passing result requires matching UBT runs for eligible modules, editor manifests and binaries, applicable Development and Shipping game products, correct packaged metadata and retained source, shaders, content, resources and third-party files. A content-only package has no expected C++ targets. Review custom inclusions such as required configuration and additional runtime files separately. Intentional exclusions from default package contents or architecture-specific module rules may require manual verification.

If a check fails, inspect the reported condition and existing UAT log. A failed copy may leave incomplete output. Never reuse or remove an existing destination automatically. If the helper cannot validate a custom layout, use a reviewed isolated manual check with separate new staging and output paths. Preserve original files, compare their hashes and require the same target and artifact evidence.

## Before calling the package ready for distribution

The helper returns `consumerLoad: pending`. In a fresh, approved consumer project on the same engine, install only the verified package and its required dependencies. Check for duplicate installations. Launch a fresh editor, verify the loaded paths and binary hashes against the package and run the relevant module, feature and content checks. Confirm the Plugins panel shows the intended version. Record failures and missing evidence separately. Repeat on each supported host before claiming native coverage.
