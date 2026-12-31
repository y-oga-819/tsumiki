import { applyD1Migrations } from 'cloudflare:test'
import { env } from 'cloudflare:workers'

// テストのファイルごとに、空の表を用意する
await applyD1Migrations(env.SHELF, env.MIGRATIONS)
