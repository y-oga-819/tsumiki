// ツールがClaudeに返す形
export const answer = (value: object) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value) }],
})

export const refuse = (error: string) => ({ ...answer({ error }), isError: true })
