// What needs attention today. Each tool says what is due in its own words.
export function dueToday(tools, recordsByTool, now) {
  return tools.flatMap(({ tool }) => (tool.today ? tool.today(recordsByTool[tool.id] ?? [], now) : [])
    .map((text) => ({ tool: tool.id, text })));
}
