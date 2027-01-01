import type { McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { imagePath, newImageId } from '../domain/image-id'
import { answer } from './answer'
import { uploadUrl } from './upload'

// 画像を1枚送るために、Claudeに渡すもの
const prepareOne = (site: string, now: Date): Promise<{ uploadUrl: string; image: string }> => {
  // 送るURLと、しまったあとのURLの両方に入れるので、名前を付けて持つ
  const imageId = newImageId()
  return uploadUrl(env, site, imageId, now).then((url) => ({
    uploadUrl: url,
    image: imagePath(imageId),
  }))
}

// 画像をしまうツールを、コネクタに足す
export const registerImageTools = (connector: McpServer, site: string): void => {
  connector.registerTool(
    'prepare_image_uploads',
    {
      title: '画像を送るURLを作る',
      description:
        '画像を送るURLを、枚数の分だけ作る。1つのURLで送れるのは1枚で、10分で切れる。`curl --fail -T 画像のファイル "uploadUrl"` で送ると、image のURLで、本人だけが見られる。まとめやガイドの文章に `![画像の説明](image のURL)` と書くと、そこに絵が出る。送れるのは、PNG、JPEG、WebPで、10MBまで。uploadUrl は、知っている人なら誰でも送れるので、会話やメモに書かない。',
      inputSchema: z.object({ count: z.int().min(1).max(30).describe('送る画像の枚数') }),
      // 呼ぶたびに新しいURLができる。URLを作るだけで、まだ何もしまわない
      annotations: { destructiveHint: false, openWorldHint: false },
    },
    (asked) =>
      Promise.all(Array.from({ length: asked.count }, () => prepareOne(site, new Date()))).then(
        (uploads) => answer({ uploads }),
      ),
  )
}
