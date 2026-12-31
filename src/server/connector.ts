import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'

const createConnector = () => {
  const connector = new McpServer({ name: 'tsumiki', version: '0.1.0' })

  connector.registerTool(
    'check_connection',
    {
      title: 'つながりを確かめる',
      description: '本棚「tsumiki」につながるかを確かめる。記事や感想は、読みも書きもしない。',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => ({ content: [{ type: 'text', text: 'tsumikiにつながりました' }] }),
  )

  return connector
}

// 呼び出しごとに新しく作る。前の呼び出しのことを覚えておく必要がない
export const connector = createMcpHandler(createConnector)
