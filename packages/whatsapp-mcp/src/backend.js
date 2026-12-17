// A backend runs tools by name. The local one calls the service in this
// process; the remote one (remote.js) forwards to a running HTTP API.
// Both faces (MCP and HTTP) only ever talk to a backend.
import { notFound } from './errors.js';
import { TOOLS, describeTool } from './tools/table.js';
import { validateArgs } from './tools/validate.js';

const BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

export function localBackend(service) {
  return {
    async listTools() {
      return TOOLS.map(describeTool);
    },

    // scopeInput: the caller's declared numbers/groups, checked per call so a
    // policy change or a newly synced group name applies at once.
    async callTool(name, args, scopeInput) {
      const tool = BY_NAME.get(name);
      if (!tool) throw notFound(`Unknown tool "${name}"`, { tools: [...BY_NAME.keys()] });
      const clean = validateArgs(tool.inputSchema, args ?? {});
      const scope = scopeInput ? service.scopeFor(scopeInput) : null;
      return tool.run(service, scope, clean);
    },
  };
}
