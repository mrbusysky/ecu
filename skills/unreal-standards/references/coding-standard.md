# Unreal C++ coding standard

This follows **Epic's C++ Coding Standard for Unreal Engine**, section by section, and adds the Unreal rules ECU enforces: object lifetime, logging, reflection, size limits. Rules marked **(ECU)** are ECU's own additions or adaptations for plugin projects. Everything else restates Epic's standard.

- **Baseline:** UE 5.9 compiles as **C++20** by default and requires at least C++20.
- **Conflicts:** where generic C++ advice differs, Epic's rules win. Where this file and Epic's current page differ, Epic's page wins. Say so in your report.

Contents:

1. Class organization
2. Copyright notice
3. Naming
4. Inclusive word choice
5. Portable C++
6. The standard library
7. Comments
8. Const correctness
9. Modern C++
10. Formatting
11. Namespaces
12. Physical dependencies
13. Encapsulation
14. API design
15. General style
16. Platform-specific code
17. Third-party code
18. Unreal object rules
19. Size and shape
20. APIs that changed in UE5

---

## 1. Class organization

Organize for the reader. Most readers use the public interface, so declare `public` first, then `protected`, then `private`.

```cpp
class FMyToolIndex final
{
public:
	explicit FMyToolIndex(const FString& InRootPath);
	int32 Num() const;

private:
	void Rebuild();
	FString RootPath;
};
```

## 2. Copyright notice

Every source file starts with a copyright line. Epic's own line is for Epic's files. **(ECU)** Your files use `// Copyright <Owner>. All Rights Reserved.`, which the scaffold writes. Never copy Epic's line onto your code.

## 3. Naming

| Prefix | For | Example |
| --- | --- | --- |
| `U` | Classes derived from `UObject` | `UMyToolSettings` |
| `A` | Classes derived from `AActor` | `AMyToolPreviewActor` |
| `S` | Slate widgets (`SWidget`) | `SMyToolPanel` |
| `F` | Structs and most other classes | `FMyToolEditorModule`, `FMyToolRow` |
| `E` | Enums | `EMyToolMode` |
| `I` | Abstract interfaces (the `UInterface` partner is `U`) | `IMyToolSource` |
| `T` | Templates | `TMyToolCache` |
| `C` | Concept-like structs (rare) | `CMyToolHashable` |
| `b` | Booleans | `bShowHidden` |

- **Case and spelling:** PascalCase for types, functions, members and locals. Use U.S. English.
- **Functions:**
  - Procedures are a strong verb plus an object: `RebuildIndex`, `ImportTextures`. Avoid vague verbs like `Handle` and `Process`.
  - Bool functions ask a yes/no question: `IsVisible()`, `ShouldRebuild()`, `HasErrors()`.
- **Parameters:**
  - A reference parameter the function writes to starts with `Out`: `OutErrors`. A bool written this way is `bOutSucceeded`.
  - Template type parameters start with `In`: `template <typename InElementType>`.
  - **(ECU)** `In` may also mark a function parameter that would otherwise shadow a member: `InPath`. Engine code does this widely.
- **Typedefs** take the prefix of what they name: `using FMyToolMap = TMap<FName, int32>;`.
- **Variables:** clear nouns, not over-abbreviated (`TextureCount`, not `TxCnt`). One declaration per line.
- **Files** are named after their main type **without** the prefix: `MyToolIndex.h` holds `FMyToolIndex`.
- **(ECU) The plugin's own names** start with the plugin's name, to avoid clashes: `FMyToolStyle`, `LogMyToolEditor`, tests under `MyTool.Editor.*`, console variables `mytool.*`.

## 4. Inclusive word choice

Names, UI text and comments use respectful, precise language:

- `allowlist`/`denylist`, not `whitelist`/`blacklist`;
- `primary`/`secondary` or `main`, not `master`/`slave`;
- "they" for a hypothetical person, "it" for things;
- no slang or idioms that don't translate;
- precise words where an everyday word is overloaded (prefer `Cancel` to `Abort` when that's what happens).

## 5. Portable C++

- **Integers:** sized types (`int32`, `uint8`, `int64`, `uint32`), never bare `int`/`long` in reflected or saved data. `int32` is fine for loop counters and container indices.
- **Bools and characters:** `bool`, not `BOOL`. `TCHAR` for characters, with string literals in `TEXT("...")`.
- **Sizes:** don't assume the size of `TCHAR`, `PTRINT` or other platform types.
- **Floating point:** `float` and `double` as the engine does. `FVector` is double precision in UE5, and `FVector3f` is single.

## 6. The standard library

Epic now prefers the standard library where it gives a better result. Unreal containers and strings stay the default in engine-facing code:

| Use | From the standard library |
| --- | --- |
| Yes, in new code | `<atomic>` (rather than `TAtomic`), `<type_traits>` where it overlaps Unreal traits, `<initializer_list>` (for braced init), `<limits>` (`std::numeric_limits`), `<cmath>` |
| Only in editor-only code | `<regex>` |
| Only with a measured gain | `memcpy`/`memset` from `<cstring>` instead of `FMemory` |
| No, except in third-party interop | `std::vector`, `std::map`, `std::string` and other containers or strings. Use `TArray`, `TMap`, `TSet`, `FString`, `TOptional`, `TVariant`, `TFunction`, `TFunctionRef` |

Don't mix Unreal and standard idioms in one API. Avoid including standard headers from your own headers.

## 7. Comments

- Write code that explains itself. Comments say **why** (intent, constraints, trade-offs), never restate **what** the code does, and never contradict it. Rewrite unclear code rather than over-commenting it.
- Document each public type and function **once**, at its public declaration, in JavaDoc style:

```cpp
/**
 * Finds textures that no material in the given folder uses.
 *
 * @param FolderPath     Content path to scan, such as "/Game/Props". Must start with "/Game".
 * @param bIncludeEngine Whether engine content counts as a user of a texture.
 * @return               Asset data of the unused textures; empty if none or the path is invalid.
 * @warning              Loads no assets; relies on the Asset Registry, so call after it finishes scanning.
 */
TArray<FAssetData> FindUnusedTextures(const FString& FolderPath, bool bIncludeEngine) const;
```

- Tags: `@param`, `@return`, `@warning`, `@note`, `@see`, `@deprecated`, each on its own line after the description.
- Give parameter units, valid ranges and impossible values. Give the return value, including what an empty or failed result means.

## 8. Const correctness

- **Arguments:** pass a read-only argument by `const&` (or a pointer to `const`).
- **Methods:** mark a method `const` when it doesn't change the object.
- **Loops:** iterate with `const` when the loop doesn't change the container: `for (const FAssetData& Asset : Assets)`.
- **Locals and by-value parameters:** prefer `const`, except a parameter you move into a container with `MoveTemp`.
- **Const pointers:** a pointer that doesn't change is `T* const Ptr`. `T& const` is illegal.
- **Return types:** **never** `const` on a return by value. It blocks moves. Returning `const TArray<FString>&` is fine.

## 9. Modern C++

- **`static_assert`** for compile-time checks: `static_assert(sizeof(FMyToolRecord) <= 64, "FMyToolRecord must fit in a cache line");`
- **Overrides:** write both `virtual` and `override` on an override. Mark classes and methods `final` when they aren't designed to be extended.
- **Null:** `nullptr`, never `NULL`.
- **`auto`:** avoid it, so types stay visible. It's allowed for lambdas, long iterator types, and template code where the type is unspellable. Avoid structured bindings.
- **Loops:** prefer range-based `for`. A `TMap` yields `TPair`s with `.Key` and `.Value` fields.
- **Lambdas:**
  - Keep them to a few statements.
  - Prefer explicit captures (`[this, Path]`) to `[&]` and `[=]`.
  - Give a large lambda an explicit return type.
  - **Deferred lambdas** (delegates, timers, async tasks) never capture locals or members by reference, and never capture raw `this` or raw `UObject*` (the GC can't see them).
  - Use `CreateWeakLambda(Object, ...)`, `CreateSPLambda(SharedThis, ...)`, or capture a `TWeakObjectPtr`/`TWeakPtr` and check it inside. A deferred lambda that breaks this rule needs a comment explaining why it's safe.
- **Enums:**
  - Always `enum class`, never old namespaced enums.
  - Reflected enums may use any size, but an existing Blueprint-exposed enum must stay `uint8`: `UENUM() enum class EMyToolMode : uint8`.
  - Flag enums need a `None = 0` value and `ENUM_CLASS_FLAGS(EMyToolFlags);` after them. Test flags with `EnumHasAnyFlags(Flags, EMyToolFlags::Hidden)`, or compare against `None`: `(Flags & EMyToolFlags::Hidden) != EMyToolFlags::None`.
- **Move semantics:** `TArray`, `TMap`, `TSet` and `FString` move. Use `MoveTemp(Value)`, Unreal's `std::move`. Returning containers and strings by value is encouraged.
- **Default member initializers** (`int32 MaxResults = 100;`) are fine for plain data and settings. Avoid them where they force wide rebuilds (widely included engine-facing headers), where they can't express the value (subobjects, values from constructor arguments, multi-step setup), or where they would split initialization between header and `.cpp`. Prefer config for user-tunable defaults.

## 10. Formatting

- Braces go on their own line (Allman style), even for one-line functions. **Always** brace `if`, `else`, `for` and `while` bodies, even single statements. `else if` lines up with its `if`.
- Indent with tabs (4 columns wide). Use spaces only to align, after the indentation. The same goes for C# (`Build.cs`).
- Pointers and references attach to the type, with one space after: `FMyToolIndex* Index`, `const FString& Path`.
- No space between a function name and its `(`.
- Every non-empty `case` ends with `break`, `return`, `continue`, or a `// falls through` comment. Every `switch` has a `default` case, which ends with `break`.
- End every file with a newline.
- If the project has a `.clang-format`, ECU runs it after each edit.

```cpp
switch (Mode)
{
case EMyToolMode::Fast:
	return ScanFast();
case EMyToolMode::Full:
	ScanFull();
	break;
default:
	ensureMsgf(false, TEXT("Unhandled mode"));
	break;
}
```

## 11. Namespaces

- Epic puts new engine APIs in `UE::...`. **(ECU) Your plugin uses its own namespace** named after the plugin, with internals in `Private`: `MyTool::Naming::MakeAssetName()`, `MyTool::Private::...`. Don't add code to Epic's `UE::` namespace.
- `UCLASS`, `USTRUCT`, `UENUM` and `UINTERFACE` types can't go in namespaces, because UnrealHeaderTool doesn't support it.
- **No `using` declarations at global scope**, in headers or in `.cpp` files. Unity builds paste `.cpp` files together, so a global `using` leaks into other files. `using` is fine inside a namespace or a function.
- Forward-declare a type inside its own namespace, or the link fails.
- Macros can't live in namespaces. Epic prefixes engine macros with `UE_`. **(ECU)** Prefix yours with the plugin's name: `MYTOOL_LOG_ONCE`.

## 12. Physical dependencies

- File names have no type prefix. Every header starts with `#pragma once`.
- **Include what you use, directly and narrowly.**
  - Include the specific header, not a catch-all like `Engine.h` or `Core.h` (`CoreMinimal.h` is acceptable).
  - **(ECU)** In a `.cpp`, include its own header first.
  - Forward-declare in headers where possible.
  - Include engine headers by their module-relative path (`"Widgets/Docking/SDockTab.h"`), never with `../`.
- In reflected headers, `#include "MyThing.generated.h"` is the **last** include.
- `Public/` holds the module's API; everything else goes in `Private/`. A public header never includes a private one. Anything another module calls needs the export macro: `class MYTOOLCORE_API UMyToolLibrary`.
- Don't structure headers around precompiled headers.
- Keep build times down:
  - split large functions;
  - inline only trivial accessors, or code that profiling proves hot;
  - use `FORCEINLINE` rarely.

## 13. Encapsulation

- Members are `private` unless they are part of the class's real interface.
- When only subclasses need access, keep the field private and give a `protected` accessor.
- Mark classes not designed for inheritance `final`.
- Without accessors, every later refactor breaks the code that reached into your fields.

## 14. API design

- **No bool flags as parameters.** Use an enum, or flag enum, that says what it means: `Scan(EMyToolScan::IncludeEngine)`, not `Scan(true)`. A bool is fine when it *is* the whole value: `SetEnabled(bool bEnabled)`.
- **Long parameter lists** become a parameter struct with defaults in its member initializers. **(ECU)** "Long" means more than about 4 or 5.
- **No overloads** that differ only by `bool` vs `FString`: a string literal can silently pick the `bool` one.
- **Interfaces** (`I` prefix) are abstract and have no member variables. Inline non-pure or static helpers are allowed.
- **UObjects** are passed by pointer, not reference. Document whether `nullptr` is allowed.
- **Results:**
  - Prefer return values: containers and strings move, so returning by value is cheap.
  - Out-parameters start with `Out`.
  - **(ECU)** Use `TOptional<T>` or `TValueOrError<T, E>` for "may fail" results, rather than a bool plus an out-param.
- **Default arguments** sparingly. A parameter struct or flag enum reads better than a row of defaults.

## 15. General style

- **Declare variables just before first use.** Split long methods into well-named helpers.
- **Fix compiler warnings.** Suppression pragmas are a last resort with a comment. ECU's hook blocks new ones.
- **No shadowing:** a local or parameter never reuses a member's or outer variable's name.
- **No anonymous literals in calls.** Use named constants (`constexpr`) or settings.
- **Readable conditions:** split a complex condition into well-named `const bool` locals.
- **Hoist work out of loops.** Build `FName`s from literals once (a `static const FName`), not on every call.
- **Statics in headers:** don't define non-trivial statics in a header. Declare them `extern` there and define them in one `.cpp`.
- **Debug code:** polish it or remove it before it's committed.
- **Formatting-only changes** (whitespace, mass renames) go in their own commit, never mixed with behavior changes.
- **Live Coding:** keep code that's likely to change out of inline functions and templates, and use statics only for constants.

## 16. Platform-specific code

- Platform code lives in folders named after the platform (`Private/Windows/`, `Private/Mac/`).
- Avoid `PLATFORM_WINDOWS`-style checks outside those folders. Use HAL functions (`FPlatformProcess`, `FPlatformMisc`, `FPlatformFileManager`) or feature defines (`WITH_EDITOR`, `PLATFORM_DESKTOP`).
- The code must still build when a platform's folder is absent.
- **(ECU)** `platforms.md` covers Windows, macOS and Linux in detail: case-sensitive includes, Windows headers, clang versus MSVC, and per-platform modules.

## 17. Third-party code

- Never change third-party code silently. Mark every change with a searchable comment that says why. Epic tags its own changes `//@UE5`. **(ECU)** Use your plugin's tag: `// @MyTool: fixed crash on empty input`.
- Third-party code pasted into your own files is wrapped in markers:

  ```cpp
  // @third party code - BEGIN LibraryName
  ...
  // @third party code - END LibraryName
  ```

- **(ECU)** Libraries live in a `ThirdParty/` folder with their license file, added to `Build.cs` as an external module. Check the license before adding one, and tell the user what it is.

---

## 18. Unreal object rules (ECU)

### Object lifetime

- `UObject`s are garbage-collected:
  - A member that keeps a UObject alive is `UPROPERTY() TObjectPtr<UThing> Thing;`.
  - A reference that must not keep it alive is `TWeakObjectPtr<UThing>`. Check `IsValid()` before use.
  - A raw `UThing*` member with no `UPROPERTY` is a bug: the GC can free the object and leave the pointer dangling.
  - Create with `NewObject<UThing>(Outer)`. Actors come from `UWorld::SpawnActor`. Never `new`/`delete` a UObject.
  - Don't use `AddToRoot()` to keep an object alive in plugin code. Own it from a `UPROPERTY`, a subsystem, or `FGCObject`.
  - A non-UObject class that must hold UObjects implements `FGCObject` (`AddReferencedObjects` + `GetReferencerName`).
- Non-UObject classes use `TUniquePtr`, `TSharedPtr`/`TSharedRef` (`MakeShared`) and `TWeakPtr`. Slate widgets are `TSharedRef`/`TSharedPtr`, made with `SNew`/`SAssignNew`.
- Delegates must not outlive what they point at:
  - Bind with `CreateSP`, `CreateUObject` or `CreateWeakLambda`.
  - Use `CreateRaw` only for objects whose lifetime you control, such as the module object, and unbind it in `ShutdownModule`.

### Strings and text

| Type | Use for |
| --- | --- |
| `FText` | Anything a user reads. `LOCTEXT("Key", "Text")` with `#define LOCTEXT_NAMESPACE "MyTool"` at the top of the `.cpp` and `#undef LOCTEXT_NAMESPACE` at the end. `FText::Format` for values |
| `FName` | Identifiers: tab IDs, menu names, property names. Case-insensitive, cheap to compare |
| `FString` | Paths, building text, everything else |

Never build user text by gluing `FString`s together, because it can't be translated.

### Logging and errors

- **Log category per module:** `DECLARE_LOG_CATEGORY_EXTERN(LogMyToolEditor, Log, All);` in a header, and `DEFINE_LOG_CATEGORY(LogMyToolEditor);` in one `.cpp`. No `LogTemp` in committed code.
- **Writing a log line:** `UE_LOG(LogMyToolEditor, Warning, TEXT("Could not read %s"), *Path);`, or `UE_LOGFMT` (from `Logging/StructuredLog.h`).
- **Levels:**
  - `Verbose`/`VeryVerbose` for detail;
  - `Log` for milestones;
  - `Warning` for problems the user can fix;
  - `Error` for failures.
- **Asserts:**
  - `check` crashes, and is compiled out of shipping builds. Use it only for programmer errors that make continuing unsafe, and never with a side effect.
  - `ensure`/`ensureMsgf` logs once and continues. It's the default in editor tools, followed by a graceful return.
  - `verify` always evaluates its expression.
- **User-facing failures** are shown (`FNotificationInfo` + `FSlateNotificationManager`, or `FMessageDialog`) and logged. Never swallow them silently.

### Reflection

- Use `UCLASS`, `USTRUCT`, `UENUM` and `UFUNCTION` only where reflection is needed: details panels, saving, garbage collection, config, or MCP toolsets.
- `GENERATED_BODY()` is the first line of the class body.
- `UPROPERTY` specifiers say intent: `EditAnywhere` vs `VisibleAnywhere`, a `Category`, `meta=(ClampMin=...)`, `Transient` for data that isn't saved.
- **No new Blueprint exposure.** Keep gameplay and shipped modules in C++. Editor-only automation can use Python under `python.md`.
  - Don't add `BlueprintCallable`, `BlueprintPure`, `BlueprintReadWrite`/`ReadOnly`, `BlueprintType`, `Blueprintable` or `BlueprintImplementableEvent` in new code.
  - Keep existing ones: UE5 Blueprints may use them.
  - The exception is a specifier an Epic system requires, such as an Unreal MCP toolset or an editor-scripting API. Add it, with a comment saying why.
- Changing reflected code (new `UPROPERTY`/`UFUNCTION`/`UCLASS`, changed headers) needs a full build with the editor closed.

### Changing objects

UObjects are changed in place:

- Call `Modify()` before changing a UObject, inside an `FScopedTransaction` for anything the user might undo.
- Keep helper logic pure where it's cheap (inputs in, results out), so it's easy to test.

---

## 19. Size and shape (ECU)

| Limit | Value | Severity in review |
| --- | --- | --- |
| Function body | 50 lines or fewer | MEDIUM |
| Source file | under 800 lines (aim for 200–400) | MEDIUM |
| Nesting | 4 levels or fewer: use early returns | MEDIUM |
| Parameters | about 4 or 5; more becomes a parameter struct | MEDIUM |
| Classes per header | one main type, named after the file | MEDIUM |

- **How to count:** lines from the function's opening brace to its closing brace, *not* counting blank lines or comment-only lines. The same rule applies to files.
- **Exceptions:**
  - test specs, where `Define()` holds many short `It` blocks (each `It` stays within the limit);
  - generated files (`.generated.h`, `.gen.cpp`);
  - tables of constant data.

  A real exception outside these gets a one-line comment at the top saying why.
- **Prefer many small files** organized by feature over a few large ones.
- **Slate:** a widget's `Construct` builds each section in a helper function, so it stays within the limit.
- **ECU checks this:** when Claude finishes, a hook checks the C++ code Claude changed in the session.
  - New code, or code that crossed a limit this session, gets split before Claude finishes, or Claude explains why it can't.
  - Code that was already too big before the session is only mentioned if it grew. Claude asks you before splitting it.

## 20. APIs that changed in UE5

Deprecated: don't use these in new code.

| Old | Current |
| --- | --- |
| `FEditorStyle` (EditorStyle module) | `FAppStyle` (SlateCore) |
| `FAssetTypeActions_Base` / `IAssetTools::RegisterAssetTypeActions` | `UAssetDefinitionDefault` (AssetDefinition module) |
| Hot Reload | Live Coding, for function bodies only |

Still allowed, but prefer the newer way:

| Older | Preferred | Note |
| --- | --- | --- |
| `FExtender` / module menu extenders | `UToolMenus::ExtendMenu` | Not deprecated; a few menus and toolbars still need `FExtender` |
| Raw `UObject*` `UPROPERTY` members | `TObjectPtr<>` | Recommended in UE5, not required |
| `TAtomic` | `std::atomic` (`<atomic>`) | Epic: `TAtomic` is only partially implemented; use `<atomic>` in new code |

Beyond this standard (threading, performance, asset loading, profiling, console variables, deprecating your own APIs, save-data versions), see `engine-practices.md`.
