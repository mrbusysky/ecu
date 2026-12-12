/** Reads the hook's JSON input from stdin. Bad or empty input becomes {} so a hook never crashes the session. */
import fs from 'node:fs';

export function readHookInput() {
  try {
    const text = fs.readFileSync(0, 'utf8');
    return text.trim() ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

/** The file a file-editing tool is about to touch, if any. */
export function editedFile(input) {
  const toolInput = input?.tool_input ?? {};
  return toolInput.file_path ?? toolInput.notebook_path ?? null;
}

/** The project folder: CLAUDE_PROJECT_DIR, else the hook's cwd. */
export function projectDirOf(input) {
  return process.env.CLAUDE_PROJECT_DIR || input?.cwd || process.cwd();
}
