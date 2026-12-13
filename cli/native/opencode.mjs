import { fileURLToPath } from 'node:url';
import { edit, guard, format } from './runtime.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));

function before(tool, args) {
  const reason = guard(root, edit(tool, args));
  if (reason) throw new Error(reason);
}

function after(tool, args) {
  format(root, edit(tool, args)?.file);
}

async function legacy() {
  return {
    'tool.execute.before': async (input, output) => before(input.tool, output.args),
    'tool.execute.after': async (input) => after(input.tool, input.args),
  };
}

const sdk = await import('@opencode/plugin').catch((error) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
});
export default sdk?.Plugin?.define
  ? sdk.Plugin.define({
      id: 'ecu',
      async setup(ctx) {
        await ctx.tool.hook('execute.before', (event) => before(event.tool, event.input));
        await ctx.tool.hook('execute.after', (event) => {
          if (event.status === 'completed') after(event.tool, event.input);
        });
      },
    })
  : legacy;
