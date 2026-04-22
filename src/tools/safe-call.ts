/**
 * Wraps an async tool handler so API/network errors return a clean
 * MCP error response instead of crashing.
 */
export async function safeCall(
  fn: () => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>,
): Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }> {
  try {
    return await fn();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      content: [{ type: "text" as const, text: `Error: ${message}` }],
      isError: true,
    };
  }
}
