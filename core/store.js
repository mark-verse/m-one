// The only way tools read and write. Swap the adapter to move to another database.
const versionKey = (tool) => `version:${tool.id}`;
const NEWER = 'This data was saved by a newer version of M_One. Update the app first.';

export function createStore(adapter) {
  // Upgrades older data once, and refuses to touch newer data.
  async function ready(tool) {
    const saved = await adapter.getMeta(versionKey(tool));
    if (saved === tool.version) return;
    if (saved > tool.version) throw new Error(NEWER);
    const records = await adapter.getAll(tool.id);
    const upgraded = saved === undefined ? records : tool.migrate(records, saved);
    await adapter.replace({ [tool.id]: upgraded }, { [versionKey(tool)]: tool.version });
  }

  return {
    async all(tool) {
      await ready(tool);
      return adapter.getAll(tool.id);
    },
    async save(tool, record) {
      await ready(tool);
      await adapter.put(tool.id, record);
    },
    // sets: [[tool, records]]. Written in one transaction.
    async replace(sets) {
      await adapter.replace(
        Object.fromEntries(sets.map(([tool, records]) => [tool.id, records])),
        Object.fromEntries(sets.map(([tool]) => [versionKey(tool), tool.version])),
      );
    },
    getMeta: (key) => adapter.getMeta(key),
    setMeta: (key, value) => adapter.setMeta(key, value),
  };
}
