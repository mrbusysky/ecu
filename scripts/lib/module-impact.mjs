/** Shortest known reverse dependency paths. Each via links to the preceding module. */
export function moduleImpact(modules, changed) {
  const reverse = new Map(modules.map(({ name }) => [name, []]));
  if (!reverse.has(changed)) throw new Error(`Unknown project module: ${changed}`);
  for (const { name, dependsOn } of modules) {
    for (const dependency of dependsOn) reverse.get(dependency)?.push(name);
  }
  const seen = new Set([changed]);
  const queue = [changed];
  const consumers = [];
  for (const via of queue) {
    for (const name of reverse.get(via).sort()) {
      if (seen.has(name)) continue;
      seen.add(name);
      queue.push(name);
      consumers.push({ name, via });
    }
  }
  return { changed, consumers };
}
