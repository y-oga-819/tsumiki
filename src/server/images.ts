import type { ImageId } from '../domain/image-id'
import type { ImageType } from '../domain/image-type'
import { AsyncOption, none, some } from '../option'

// 画像をしまう。入れ替えると、しばらく前の画像が見えることがあるので、新しい画像には新しい識別子を付ける
export const saveImage = (
  images: KVNamespace,
  id: ImageId,
  type: ImageType,
  bytes: ArrayBuffer,
): Promise<void> => images.put(id, bytes, { metadata: { type } })

// 中身を全部読み込まずに、届いた分からブラウザへ流せる形で返す。なければ none
export const findImage = (
  images: KVNamespace,
  id: ImageId,
): AsyncOption<{ type: ImageType; bytes: ReadableStream }> =>
  AsyncOption.from(
    images
      .getWithMetadata<{ type: ImageType }>(id, 'stream')
      .then((found) =>
        found.value && found.metadata
          ? some({ type: found.metadata.type, bytes: found.value })
          : none,
      ),
  )
