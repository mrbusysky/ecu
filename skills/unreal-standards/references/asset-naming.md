# Asset naming

Apply these naming rules to assets created or renamed by C++ and editor Python tools. This follows **Epic's recommended asset naming conventions**. A project's own conventions take precedence: check existing assets first, and match them.

## The pattern

`[AssetTypePrefix]_[AssetName]_[Descriptor]_[OptionalVariantLetterOrNumber]`

- **AssetTypePrefix:** the type, from the table below.
- **AssetName:** what it is, in PascalCase: `Rock`, `MainMenu`.
- **Descriptor:** how it's used, when that matters: `T_Rock_Normal`, `T_Rock_Opacity`.
- **Variant:** a letter or number for versions: `SM_Rock_01`, `SM_Rock_02`.

Examples: `SM_Crate_Wooden`, `T_Crate_Wooden_Normal`, `MI_Crate_Wooden_Damaged`.

## Prefixes

| Asset type | Prefix |
| --- | --- |
| Static Mesh | `SM_` |
| Skeletal Mesh | `SK_` |
| Skeleton | `SKEL_` |
| Physics Asset | `PHYS_` |
| Physics Material | `PM_` |
| Material | `M_` |
| Material Instance | `MI_` |
| Post Process Material | `PPM_` |
| Texture | `T_` |
| HDRI | `HDR_` |
| Data Table | `DT_` |
| Curve Table | `CT_` |
| Niagara System / Emitter / Function | `FXS_` / `FXE_` / `FXF_` |
| Animation Sequence / Montage / Blend Space | `AS_` / `AM_` / `BS_` |
| Level Sequence | `LS_` |
| Media Source / Player / Output / Profile | `MS_` / `MP_` / `MO_` / `MPR_` |
| Remote Control Preset | `RCP_` |
| Level Snapshot | `SNAP_` |

For one Actor Blueprint, use the exact approved `BP_` name in an existing writable project content subfolder. Stop if project conventions conflict, the name is invalid or there is a collision. Never add a prefix or suffix, rename or overwrite the asset.

Use Epic's other Blueprint prefixes (`ABP_`, `WBP_`, `AC_`, `BI_`, `E_`, `F_`) only to find or report existing assets.

Epic's list isn't complete. For other types, follow the same pattern with a short, clear prefix.

## Your plugin's own asset types (ECU)

- **Pick one prefix per asset class**, and write it down in the asset definition's comment. Example: `UMyToolPreset` assets are `MTP_`.
- **Data assets:** `DA_` is common for `UPrimaryDataAsset`/`UDataAsset` subclasses. Use it unless the project already does something else.
- **Factories name new assets** with the prefix: `MTP_NewPreset`, not `NewMyToolPreset`.

## Rules for tools that create or rename assets (ECU)

- **Names:**
  - Use letters, digits and underscores only.
  - No spaces.
  - Keep names short: deep folders plus long names can exceed Windows path limits in packaged builds.
- **Folders:**
  - Put generated assets under one clear folder, such as `/Game/<Plugin>/Generated/`.
  - Never put them in the content root, or in another plugin's content.
- **Renaming:**
  - Rename with `IAssetTools::RenameAssets` (or `UEditorAssetLibrary::RenameAsset`), which fixes references and leaves redirectors.
  - Never move `.uasset` files on disk.
  - Offer to fix up redirectors afterwards.

### Other assets

- **Never overwrite** an existing asset with the same name without asking. Create `_01`, `_02` variants, or stop and ask.
- **Check names in code.** When a tool takes a name from the user, validate it, and add the prefix if it's missing.
