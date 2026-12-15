/** One description of the Unreal project around a folder, shared by ue-env and the session hook. */
import path from 'node:path';
import { findUProject, readEngineAssociation, readUnrealMcpConfig } from './uproject.mjs';
import { resolveEngineDir, engineTools, engineBuildKind } from './engine.mjs';

function associationOf(uproject) {
  try {
    return { association: readEngineAssociation(uproject), problem: null };
  } catch (error) {
    return { association: '', problem: error.message };
  }
}

/** Null outside an Unreal project; otherwise the project, engine and MCP facts. Never throws for bad files. */
export function describeProject(startDir, {
  env = process.env, platform = process.platform, harness, inEditor = false, uproject = findUProject(startDir),
} = {}) {
  if (!uproject) return null;
  const projectDir = path.dirname(uproject);
  const { association, problem: uprojectProblem } = associationOf(uproject);
  const engine = resolveEngineDir({ association, uprojectDir: projectDir, env, platform });
  const mcp = inEditor || harness === 'portable'
    ? { url: null, source: null, problem: null }
    : readUnrealMcpConfig(projectDir, { harness });
  return {
    uproject,
    projectDir,
    projectName: path.basename(uproject, '.uproject'),
    engineAssociation: association,
    engineDir: engine.engineDir,
    engineSource: engine.source ?? null,
    engineBuild: engineBuildKind(engine.engineDir),
    problem: uprojectProblem ?? engine.reason ?? null,
    tools: engine.engineDir ? engineTools(engine.engineDir, platform) : null,
    mcpUrl: mcp.url,
    mcpProblem: mcp.problem,
    mcpSource: mcp.source,
    ...(mcp.warnings && { mcpWarnings: mcp.warnings }),
    platform,
  };
}
