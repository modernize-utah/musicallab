/** Shapes a tool response so the text block and structuredContent always carry the same object. */
export function toolResult<T extends Record<string, unknown>>(data: T) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data) }], structuredContent: data };
}
