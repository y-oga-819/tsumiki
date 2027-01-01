import { type ImageId, imagePath } from '../domain/image-id'
import { html, type Html } from '../html'

// すぐ右に題名があるので、読み上げでは飛ばす。画面の外の書影は、近くまで動かしてから読み込む
// まだない本にも同じ大きさの枠を出して、題名の左の端をそろえる。読み込み中と間違えないように、字を入れる
export const coverOf = (cover: ImageId | null): Html =>
  cover === null
    ? html`<div class="cover" aria-hidden="true">No<br />Image</div>`
    : html`<img class="cover" src="${imagePath(cover)}" alt="" loading="lazy" />`
