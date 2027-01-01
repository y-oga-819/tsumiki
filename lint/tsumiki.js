// CLAUDE.md の「コード」の決まりのうち、Oxlintに初めからはないもの

const CHANGING_METHODS = [
  'push',
  'pop',
  'shift',
  'unshift',
  'splice',
  'sort',
  'reverse',
  'fill',
  'copyWithin',
  'set',
  'append',
  'delete',
  'clear',
]

const REPLACE = '値を書き換えず、新しい値を作って返してください。'

const noMutation = {
  create: (context) => {
    const report = (node) => context.report({ node, message: REPLACE })
    return {
      'VariableDeclaration[kind!="const"]': report,
      AssignmentExpression: report,
      UpdateExpression: report,
      'UnaryExpression[operator="delete"]': report,
      'CallExpression > MemberExpression.callee': (member) =>
        CHANGING_METHODS.includes(member.property.name) && report(member.property),
    }
  },
}

const noUnpacking = {
  create: (context) => ({
    'VariableDeclarator > ObjectPattern.id': (node) =>
      context.report({ node, message: '項目を変数に展開せず、x.a と書いてください。' }),
  }),
}

const isFunction = (node) => /Function/.test(node.type)

const functionAround = (node) =>
  node === null || isFunction(node) ? node : functionAround(node.parent)

const awaitWithReason = {
  create: (context) => ({
    AwaitExpression: (node) => {
      const around = functionAround(node)
      return (
        (around === null || context.sourceCode.getCommentsInside(around).length === 0) &&
        context.report({
          node,
          message:
            'then や andThen でつないでください。つながないほうがよければ、この関数の中に、理由をコメントで書いてください。',
        })
      )
    },
  }),
}

export default {
  meta: { name: 'tsumiki' },
  rules: {
    'no-mutation': noMutation,
    'no-unpacking': noUnpacking,
    'await-with-reason': awaitWithReason,
  },
}
