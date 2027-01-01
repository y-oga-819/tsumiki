import { describe, it } from 'node:test'
import { RuleTester } from 'oxlint/plugins-dev'
import tsumiki from './tsumiki.js'

// node:test の describe と it は Promise を返すが、終わりはテストを動かす側が待つ
RuleTester.describe = (name, run) => void describe(name, run)
RuleTester.it = (name, run) => void it(name, run)

const check = (rule, cases) =>
  new RuleTester().run(rule, tsumiki.rules[rule], {
    valid: cases.valid,
    invalid: cases.invalid.map((code) => ({ code, errors: 1 })),
  })

check('no-mutation', {
  valid: ['const a = [...b, 1]', 'const a = b.toSorted()', 'const a = { ...b, c: 1 }'],
  invalid: [
    'let a',
    'a.b = 1',
    'a.b++',
    'delete a.b',
    'a.push(1)',
    'a.sort()',
    "headers.set('location', '/')",
  ],
})

check('no-unpacking', {
  valid: ['const a = x.a', 'const f = ({ a }) => a', 'const [a] = x'],
  invalid: ['const { a, b } = x', 'const { a } = f()'],
})

check('await-with-reason', {
  valid: [
    'const f = () => g().then(h)',
    `const f = async () => {
      // a は2回使うので、名前を付けて持つ
      const a = await g()
      return [a, a]
    }`,
  ],
  invalid: [
    'const f = async () => h(await g())',
    `// 関数の外のコメントは、理由とみなさない
    const f = async () => h(await g())`,
    `const outer = () => {
      // 外側の関数のコメントも、理由とみなさない
      return async () => h(await g())
    }`,
  ],
})
