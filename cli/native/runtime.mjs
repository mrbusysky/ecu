import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkPath, hasUnrealDescriptor } from '../../hooks/scripts/lib/guard.mjs';
import { checkWeakening } from '../../hooks/scripts/lib/config-guard.mjs';
import { shouldFormat, findClangFormatConfig, formatFile } from '../../hooks/scripts/lib/format.mjs';

export const guidance = 'ECU Unreal skills available. Use ecu-doctor to verify the project before building.';

export function context(root) {
  if (!hasUnrealDescriptor(root)) return '';
  const handoff = '.agents/plans/ecu-handoff.md';
  return guidance + (fs.existsSync(path.join(root, handoff)) ? ' Check ' + handoff + ' before resuming.' : '');
}

// Never interpret shell commands or tool results as edits.
export function edit(tool, args) {
  const name = String(tool)
    .replace(/^file_system\./, '')
    .replaceAll('_', '')
    .toLowerCase();
  if (
    ![
      'edit',
      'write',
      'writefile',
      'editfile',
      'replace',
      'create',
      'createfile',
      'strreplacefile',
      'strreplace',
      'fswrite',
    ].includes(name)
  )
    return;
  const file = args?.file_path ?? args?.filePath ?? args?.path ?? args?.target_file;
  if (typeof file !== 'string' || !file || file.includes('\0')) return;
  const content = args.content ?? args.file_text ?? args.fileText;
  return {
    file,
    content,
    old: args.old_string ?? args.oldString ?? args.oldText ?? args.old_str,
    next: args.new_string ?? args.newString ?? args.newText ?? args.new_str,
  };
}

export function guard(root, change) {
  if (!change) return;
  const file = path.resolve(root, change.file);
  const hit = checkPath(file, { projectDir: root, cwd: root, env: process.env });
  if (hit.blocked) return hit.reason;
  const rel = path.relative(root, file);
  if (rel.startsWith('..') || path.isAbsolute(rel) || !hasUnrealDescriptor(root)) return;
  const write = typeof change.content === 'string';
  const input = { file_path: file, content: change.content, old_string: change.old, new_string: change.next };
  return checkWeakening({ toolName: write ? 'Write' : 'Edit', toolInput: input, env: process.env }).reason;
}

// All formatters live at <project>/<client>/skills/ecu-unreal-standards/cli/native/runtime.mjs.
// A host can report a different workspace. Never use that event to select a new write root.
const installedProject = fileURLToPath(new URL('../../../../../', import.meta.url));

export function format(root, file) {
  if (!shouldFormat(file)) return;
  try {
    const project = fs.realpathSync(root);
    if (path.relative(installedProject, project) || !hasUnrealDescriptor(project)) return;
    const absolute = path.resolve(root, file);
    const rel = path.relative(root, absolute);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return;
    if (checkPath(absolute, { projectDir: root, env: process.env }).blocked) return;
    const stat = fs.lstatSync(absolute);
    if (!stat.isFile() || stat.nlink !== 1 || fs.realpathSync(absolute) !== path.join(project, rel)) return;
    if (findClangFormatConfig(path.dirname(absolute), root)) formatFile(absolute);
  } catch {
    // A concurrent rename or missing formatter must not interrupt an edit.
  }
}
