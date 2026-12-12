#!/usr/bin/env node
/**
 * Lists reflected symbols (UCLASS, USTRUCT, UENUM, UINTERFACE, UFUNCTION, UPROPERTY) in the headers
 * under a folder, with why each may be used outside C++. Use before deleting or renaming anything.
 * Usage: node reflected-symbols.mjs --path <plugin, module folder or header>
 */
import fs from 'node:fs';
import path from 'node:path';
import { runCli, requireArg } from './lib/cli.mjs';
import { listReflectedSymbols } from './lib/reflection.mjs';

const HEADER_EXTENSIONS = new Set(['.h', '.hpp']);
const SKIPPED_DIRS = new Set(['intermediate', 'binaries', 'saved', 'deriveddatacache', '.git', 'node_modules']);

function headersUnder(target) {
  if (fs.statSync(target).isFile()) return [target];
  const found = [];
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const full = path.join(target, entry.name);
    if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name.toLowerCase())) found.push(...headersUnder(full));
    if (entry.isFile() && HEADER_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) found.push(full);
  }
  return found;
}

runCli((args) => {
  const target = path.resolve(requireArg(args, 'path', 'node reflected-symbols.mjs --path Plugins/MyTool'));
  if (!fs.existsSync(target)) throw new Error(`${target} not found.`);
  const files = headersUnder(target);
  const symbols = files.flatMap((file) =>
    listReflectedSymbols(fs.readFileSync(file, 'utf8')).map((symbol) => ({ file, ...symbol })),
  );
  return { path: target, filesScanned: files.length, symbols };
});
