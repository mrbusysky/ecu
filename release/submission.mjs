import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Keep feedback advisory. No comments, labels or edits are made to the submission.
export function submission(event) {
  const pr = event.pull_request;
  const body = (pr ?? event.issue)?.body ?? '';
  const sections = new Map();
  const clean = body.replace(/<!--[\s\S]*?-->/g, '').replaceAll('_No response_', '');
  for (const section of clean.split(/^#{2,3}\s+/m).slice(1)) {
    const [heading, ...lines] = section.split(/\r?\n/);
    sections.set(heading.trim(), lines.join('\n').trim());
  }
  const headings = pr
    ? ['What this changes', 'Tested with']
    : sections.has('The problem')
      ? ['The problem']
      : ['What happened', 'Versions', 'Operating system'];
  return headings.filter((h) => !sections.get(h));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  for (const h of submission(event)) process.stdout.write('::warning::Please include the section ' + h + '\n');
}
