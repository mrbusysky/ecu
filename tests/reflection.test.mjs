import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listReflectedSymbols } from '../scripts/lib/reflection.mjs';

const HEADER = `// Copyright Ada.
#pragma once
#include "MyThing.generated.h"

/* UCLASS() in a comment must be ignored */
UCLASS(BlueprintType, config = Editor, meta = (DisplayName = "My Thing"))
class MYTOOL_API UMyThing final : public UObject
{
	GENERATED_BODY()

public:
	UFUNCTION(BlueprintCallable, Category = "My Tool")
	static FString MakeAssetName(const FString& Base);

	UFUNCTION()
	void
	OnChanged(int32 NewValue) const;

	UFUNCTION(Exec)
	void DumpState();

	UPROPERTY(config, EditAnywhere, Category = "General")
	bool bShowSummary = true;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, meta = (ClampMin = "0", ClampMax = "10"))
	TArray<TObjectPtr<UTexture2D>> Icons;

	UPROPERTY()
	int32 Count{0};
};

USTRUCT()
struct FMyRow
{
	GENERATED_BODY()
	UPROPERTY() float Weight = 1.0f;
};

UENUM(BlueprintType)
enum class EMyMode : uint8 { A, B };

UINTERFACE(MinimalAPI)
class UMySource : public UInterface { GENERATED_BODY() };
`;

test('lists every reflected class, struct, enum, interface, function and property', () => {
  const symbols = listReflectedSymbols(HEADER);
  const summary = symbols.map((s) => `${s.kind}:${s.name}`);
  assert.deepEqual(summary, [
    'class:UMyThing',
    'function:MakeAssetName',
    'function:OnChanged',
    'function:DumpState',
    'property:bShowSummary',
    'property:Icons',
    'property:Count',
    'struct:FMyRow',
    'property:Weight',
    'enum:EMyMode',
    'enum value:A',
    'enum value:B',
    'interface:UMySource',
  ]);
});

test('records the line of each macro and its owner type', () => {
  const symbols = listReflectedSymbols(HEADER);
  const make = symbols.find((s) => s.name === 'MakeAssetName');
  assert.equal(make.line, 12);
  assert.equal(make.owner, 'UMyThing');
  assert.equal(symbols.find((s) => s.name === 'Weight').owner, 'FMyRow');
});

test('says why a symbol may be used outside C++', () => {
  const byName = Object.fromEntries(listReflectedSymbols(HEADER).map((s) => [s.name, s.usedOutsideCpp]));
  assert.deepEqual(byName.UMyThing, ['saved in assets', 'Blueprint', 'config']);
  assert.deepEqual(byName.MakeAssetName, ['Blueprint']);
  assert.deepEqual(byName.DumpState, ['console command']);
  assert.deepEqual(byName.bShowSummary, ['saved in assets', 'config']);
  assert.deepEqual(byName.Icons, ['saved in assets', 'Blueprint']);
  assert.deepEqual(byName.OnChanged, ['delegate binding by name']);
  assert.deepEqual(byName.EMyMode, ['saved in assets', 'Blueprint']);
});

test('a private serialized property remains a potential asset reference without C++ callers', () => {
  const [field] = listReflectedSymbols('UPROPERTY()\nint32 InventoryRevision;');
  assert.deepEqual(field.usedOutsideCpp, ['saved in assets']);
  assert.equal(field.name, 'InventoryRevision');
});

test('ignores files without reflection macros', () => {
  assert.deepEqual(listReflectedSymbols('class FPlain { void Go(); };'), []);
});

const TRICKY = `
UCLASS()
class MYTOOL_API UE_DEPRECATED(5.4, "Use UNew") UOldThing : public UObject { GENERATED_BODY() };

USTRUCT()
struct alignas(16) FAligned
{
	GENERATED_BODY()
	UPROPERTY() float Value = 0.f;
};

UINTERFACE(MinimalAPI)
class UMySource : public UInterface { GENERATED_BODY() };

class MYTOOL_API IMySource
{
	GENERATED_BODY()
public:
	UFUNCTION(BlueprintNativeEvent)
	void Provide();
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnThingChanged, int32, NewValue);
DECLARE_DYNAMIC_DELEGATE_RetVal_OneParam(bool, FCanUse, int32, Index);

UENUM()
namespace EOldStyle { enum Type { First, Second }; }

UENUM()
enum class EMyMode : uint8
{
	Alpha UMETA(DisplayName = "Alpha"),
	Beta = 3,
	Gamma
};

UCLASS()
class UQuoteHolder : public UObject
{
	GENERATED_BODY()
	TCHAR Quote = '"'; UPROPERTY() int32 AfterQuote = 0;
	UFUNCTION(CallInEditor) void Rebuild();
};
`;

test('handles deprecated and aligned types, interface owners, dynamic delegates and old-style enums', () => {
  const symbols = listReflectedSymbols(TRICKY);
  const find = (name) => symbols.find((s) => s.name === name);
  assert.equal(find('UOldThing')?.kind, 'class');
  assert.equal(find('FAligned')?.kind, 'struct');
  assert.equal(find('Value')?.owner, 'FAligned');
  assert.equal(find('Provide')?.owner, 'IMySource');
  assert.equal(find('FOnThingChanged')?.kind, 'delegate');
  assert.equal(find('FCanUse')?.kind, 'delegate');
  assert.equal(find('EOldStyle')?.kind, 'enum');
  assert.equal(find('AfterQuote')?.owner, 'UQuoteHolder');
  assert.equal(symbols.some((s) => s.name === 'UE_DEPRECATED' || s.name === 'alignas'), false);
});

test('lists enum values, which assets save by name', () => {
  const values = listReflectedSymbols(TRICKY).filter((s) => s.kind === 'enum value' && s.owner === 'EMyMode');
  assert.deepEqual(values.map((v) => v.name), ['Alpha', 'Beta', 'Gamma']);
  assert.deepEqual(values[0].usedOutsideCpp, ['saved in assets']);
});

test('CallInEditor functions are Details panel buttons', () => {
  const rebuild = listReflectedSymbols(TRICKY).find((s) => s.name === 'Rebuild');
  assert.deepEqual(rebuild.usedOutsideCpp, ['Details panel button']);
});

test('lists every value of a flag enum that uses shifts and ors', () => {
  const header = 'UENUM()\nenum class EFlags : uint8\n{\n\tNone = 0,\n\tA = 1 << 0,\n\tB = 1 << 1,\n\tC = (A | B)\n};\nENUM_CLASS_FLAGS(EFlags);\n';
  const values = listReflectedSymbols(header).filter((s) => s.kind === 'enum value').map((s) => s.name);
  assert.deepEqual(values, ['None', 'A', 'B', 'C']);
});
