import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countCodeLines, findFunctions, sizeIssues, LIMITS } from '../hooks/scripts/lib/size-check.mjs';

const body = (n, indent = '\t') => Array.from({ length: n }, (_, i) => `${indent}Value += ${i};`).join('\n');

test('counts code lines without blank or comment-only lines', () => {
  const text = '// header comment\n\n/* block\n   comment */\nint32 A = 1;\n\n  // note\nint32 B = 2; // trailing\n';
  assert.equal(countCodeLines(text), 2);
});

test('finds top-level and member function bodies with their size', () => {
  const source = `
namespace MyTool
{
	int32 Small()
	{
		return 1;
	}
}

class FThing final
{
public:
	bool IsReady() const { return bReady; }
private:
	bool bReady = false;
};

void FThing::Rebuild(const FString& Path) const
{
	int32 Value = 0;
${body(60)}
	if (Value > 0)
	{
		Value = 0;
	}
	for (int32 I = 0; I < 3; ++I)
	{
		Value += I;
	}
}
`;
  const functions = findFunctions(source);
  assert.deepEqual(functions.map((f) => f.name), ['Small', 'IsReady', 'FThing::Rebuild']);
  const rebuild = functions.find((f) => f.name === 'FThing::Rebuild');
  assert.equal(rebuild.codeLines, 69);
  assert.equal(functions.find((f) => f.name === 'Small').codeLines, 1);
});

test('lambdas, control blocks and initializer lists belong to their function', () => {
  const source = `
FMyModule::FMyModule()
	: Count(0)
	, Name(TEXT("x"))
{
	auto Fn = [this]()
	{
		return Count;
	};
	switch (Count)
	{
	default:
		break;
	}
}

bool operator==(const FA& A, const FA& B)
{
	return A.Id == B.Id;
}
`;
  const functions = findFunctions(source);
  assert.deepEqual(functions.map((f) => f.name), ['FMyModule::FMyModule', 'operator==']);
});

test('flags a long function only when this session touched it', () => {
  const source = `void Long()\n{\n${body(55)}\n}\n\nvoid Other()\n{\n${body(55)}\n}\n`;
  const touched = [{ line: 5, text: 'x' }];
  const issues = sizeIssues({ file: 'A.cpp', text: source, addedLines: touched });
  assert.deepEqual(issues.map((i) => `${i.kind}:${i.name ?? ''}`), ['function:Long']);
  assert.equal(issues[0].line, 1);
  assert.equal(issues[0].lines, 55);
});

test('flags a file over the limit', () => {
  const lines = Array.from({ length: LIMITS.fileLines + 5 }, (_, i) => `int32 V${i} = ${i};`).join('\n');
  const issues = sizeIssues({ file: 'Big.cpp', text: lines, addedLines: [{ line: 1, text: 'x' }] });
  assert.equal(issues[0].kind, 'file');
  assert.equal(issues[0].lines, LIMITS.fileLines + 5);
});

test('test spec Define() blocks and generated files are exceptions', () => {
  const spec = `void FMySpec::Define()\n{\n${body(80)}\n}\n`;
  assert.deepEqual(sizeIssues({ file: 'MySpec.cpp', text: spec, addedLines: [{ line: 3, text: 'x' }] }), []);
  const generated = Array.from({ length: 900 }, () => 'int32 X;').join('\n');
  assert.deepEqual(sizeIssues({ file: 'Thing.generated.h', text: generated, addedLines: [{ line: 1, text: 'x' }] }), []);
  assert.deepEqual(sizeIssues({ file: 'Module.gen.cpp', text: generated, addedLines: [{ line: 1, text: 'x' }] }), []);
});

test('ignores strings and comments that contain braces', () => {
  const source = `void F()\n{\n\tconst TCHAR* Text = TEXT("{ not a block }"); // { nor this\n\t/* } */\n\treturn;\n}\n`;
  const functions = findFunctions(source);
  assert.equal(functions.length, 1);
  assert.equal(functions[0].codeLines, 2);
});

test('reads trailing return types, brace-init initializer lists and #if/#else branches', () => {
  const source = `
auto FThing::Count() const -> int32
{
	return Total;
}

FThing::FThing()
	: X(0)
	, Y{1}
{
${body(3)}
}

#if WITH_EDITOR
void F()
{
#else
void F()
{
#endif
	Value = 1;
}

void G()
{
	Value = 2;
}
`;
  const functions = findFunctions(source);
  assert.deepEqual(functions.map((f) => `${f.name}:${f.codeLines}`), ['FThing::Count:1', 'FThing::FThing:3', 'F:1', 'G:1']);
});

test('measures each It block inside a spec Define()', () => {
  const spec = `void FMySpec::Define()\n{\n\tDescribe("A", [this]()\n\t{\n\t\tIt("is long", [this]()\n\t\t{\n${body(55, '\t\t\t')}\n\t\t});\n\t\tIt("is short", [this]()\n\t\t{\n\t\t\tTestTrue(TEXT("x"), true);\n\t\t});\n\t});\n}\n`;
  const issues = sizeIssues({ file: 'MySpec.cpp', text: spec, addedLines: [{ line: 8, text: 'x' }] });
  assert.equal(issues.length, 1);
  assert.equal(issues[0].name, 'It block in FMySpec::Define');
  assert.equal(issues[0].lines, 55);
});

test('code that was already too big is reported separately, only if it grew', () => {
  const before = `void Old()\n{\n${body(60)}\n}\n`;
  const grew = `void Old()\n{\n${body(62)}\n}\n`;
  const same = `void Old()\n{\n${body(59)}\n\tValue = 1;\n}\n`;
  const grown = sizeIssues({ file: 'A.cpp', text: grew, before, addedLines: [{ line: 3, text: 'x' }] });
  assert.deepEqual(grown.map((i) => `${i.kind}:${i.preexisting}`), ['function:true']);
  assert.deepEqual(sizeIssues({ file: 'A.cpp', text: same, before, addedLines: [{ line: 62, text: 'x' }] }), []);

  const crossed = sizeIssues({ file: 'A.cpp', text: grew, before: `void Old()\n{\n${body(10)}\n}\n`, addedLines: [{ line: 3, text: 'x' }] });
  assert.deepEqual(crossed.map((i) => `${i.kind}:${i.preexisting}`), ['function:false']);

  const bigBefore = Array.from({ length: 900 }, (_, i) => `int32 V${i};`).join('\n');
  const bigAfter = `${bigBefore}\nint32 Extra;`;
  assert.deepEqual(
    sizeIssues({ file: 'B.cpp', text: bigAfter, before: bigBefore, addedLines: [{ line: 901, text: 'x' }] }).map((i) => `${i.kind}:${i.preexisting}`),
    ['file:true'],
  );
  assert.deepEqual(sizeIssues({ file: 'B.cpp', text: bigBefore, before: bigBefore, addedLines: [{ line: 1, text: 'x' }] }), []);
});

test('stays fast on very large files', () => {
  const big = Array.from({ length: 3000 }, (_, i) => `void F${i}()\n{\n${body(8)}\n}\n`).join('\n');
  const started = Date.now();
  assert.equal(findFunctions(big).length, 3000);
  assert.ok(Date.now() - started < 1500, `took ${Date.now() - started} ms`);
});
