import { scene } from './shoot.mjs'

await scene(
  async () => {},
  async ({ page, logIn, open, show }) => {
    await logIn()
    await open('/')
    await page.locator('body').waitFor()
    await show('1_記事がないとき')
  },
)
