import { scene } from './shoot.mjs'
await scene(() => undefined, async ({ page, logIn, open, show }) => {
  await logIn(); await open('/tasks'); await page.getByText('タスク').first().waitFor(); await show('1_タスク')
})
