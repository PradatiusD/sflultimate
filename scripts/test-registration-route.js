const assert = require('assert').strict
const { readFileSync } = require('fs')
const { createRequire } = require('module')
const { join } = require('path')
const { test } = require('node:test')
const { runInThisContext } = require('vm')
const { transformFileSync } = require('@babel/core')
const { buildSchema, execute } = require('graphql')

const filename = require.resolve('../app/next/pages/api/register')
const { code } = transformFileSync(filename, {
  babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']
})
const routeRequire = createRequire(filename)
const loaded = { exports: {} }
const replacements = {
  [routeRequire.resolve('../../lib/payment-utils')]: { validateRecaptchaToken: async () => ({ success: true, score: 1 }) },
  [routeRequire.resolve('../../lib/league-utils')]: { addLeagueStatus: () => {} },
  [routeRequire.resolve('./utils')]: { SendEmail: async () => {} },
  [routeRequire.resolve('../../lib/slack')]: { notify: () => {} },
  [routeRequire.resolve('../../lib/mailerlite')]: { createSubscriber: async () => {} }
}
runInThisContext('(function(require,module,exports){' + code + '\n})')(
  name => replacements[routeRequire.resolve(name)] || routeRequire(name), loaded, loaded.exports
)
const handler = loaded.exports.default
const schema = buildSchema(readFileSync(join(__dirname, '../app/schema.graphql'), 'utf8'))

for (const [label, fields, expected] of [
  ['omitted', {}, null],
  ['blank', { participation: '' }, null],
  ['selected', { participation: '50' }, 50]
]) {
  test(`registers a player when expected attendance is ${label}`, async () => {
    let savedParticipation
    global.sflKeystone = {
      createContext: () => ({ sudo: () => ({}) }),
      executeGraphQL: ({ query, variables }) => execute({
        schema,
        document: query,
        variableValues: variables,
        rootValue: {
          allLeagues: () => [{ slug: 'test-league', requestShirtSize: false, pricingRegularAdult: 70 }],
          createPlayer: ({ data }) => {
            savedParticipation = data.participation
            return { id: 'test-player', email: data.email }
          }
        }
      })
    }

    try {
      let redirect
      await handler({
        method: 'POST',
        headers: { referer: 'http://localhost:3000/leagues/test-league/register?disable_payment=true' },
        body: {
          firstName: 'Test',
          lastName: 'Player',
          email: 'player@example.test',
          age: '30',
          athleticismLevel: '3',
          experienceLevel: '3',
          throwsLevel: '3',
          registrationLevel: 'Adult',
          leagueId: 'test-league',
          ...fields
        }
      }, { redirect (url) { redirect = url } })
      assert.equal(redirect, '/confirmation?id=test-player&leagueId=test-league')
      assert.equal(savedParticipation, expected)
    } finally {
      delete global.sflKeystone
    }
  })
}
