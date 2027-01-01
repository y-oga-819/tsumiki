// ツールがClaudeに返す形
type Answer = { content: { type: 'text'; text: string }[]; isError?: boolean }

export const answer = (value: object): Answer => ({
  content: [{ type: 'text', text: JSON.stringify(value) }],
})

export const refuse = (error: string): Answer => ({ ...answer({ error }), isError: true })
