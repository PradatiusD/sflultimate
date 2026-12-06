const assert = require('assert')
const path = require('path')
const { createRequire } = require('module')
const { transformFileSync } = require('@babel/core')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { parse } = require('node-html-parser')

process.env.NODE_ENV = 'test'

const player = { _id: 'player', id: 'player', firstName: 'Sample', lastName: 'Player', gender: 'Other' }
const awayPlayer = { ...player, _id: 'away-player', id: 'away-player', firstName: 'Away' }
const sharedPlayer = { ...player, _id: 'shared-player', id: 'shared-player', firstName: 'Shared' }
const league = { id: 'league', title: 'Fixture League' }
const teams = [
  { id: 'home', name: 'Home Team', color: '#fff', players: [player, sharedPlayer] },
  { id: 'away', name: 'Away Team', color: '#fff', players: [awayPlayer, sharedPlayer] }
]
const overrides = {
  'server-graphql-client': { query: async () => ({ data: { allLeagues: [league], allPlayers: [player, awayPlayer, sharedPlayer], allTeams: teams } }) },
  'global-server-side-props': { updateWithGlobalServerSideProps: async props => { props.leagues = [] } },
  Navigation: { HeaderNavigation: () => null },
  SeoHead: () => null
}
const loaded = new Map()

function load (filename) {
  if (!loaded.has(filename)) {
    const { code } = transformFileSync(filename, { babelrc: false, configFile: false, presets: [require.resolve('next/babel')] })
    const localRequire = createRequire(filename)
    const requireDependency = name => name.startsWith('.')
      ? overrides[path.basename(name)] || load(localRequire.resolve(name))
      : localRequire(name)
    const componentModule = { exports: {} }
    require('vm').runInThisContext(`(function (require, module, exports) { ${code}\n})`, { filename })(requireDependency, componentModule, componentModule.exports)
    loaded.set(filename, componentModule.exports)
  }
  return loaded.get(filename)
}

function mockModel (documents) {
  return {
    find (filter) {
      const [key, { $in: ids }] = Object.entries(filter)[0]
      const found = documents.filter(doc => ids.includes(doc[key]))
      return {
        select (projection) {
          const fields = projection.split(' ')
          const rows = found.map(doc => Object.fromEntries(Object.entries(doc).filter(([key]) => key === '_id' || fields.includes(key))))
          return { lean: async () => rows, populate () { return this } }
        }
      }
    }
  }
}

function setFixture (games, stats) {
  global.sflKeystone = {
    lists: {
      Game: { adapter: { model: mockModel(games.map(game => ({ league: league.id, ...game }))) } },
      PlayerGameStat: { adapter: { model: mockModel(stats) } }
    }
  }
}

const scored = { _id: 'scored', homeTeam: 'home', awayTeam: 'away', homeTeamScore: 20, awayTeamScore: 0 }
const played = { game: 'scored', player, scores: 15, assists: 19 }

function teamRows (notice) {
  return notice.querySelectorAll('tbody tr').map(row => row.querySelectorAll('th, td').map(cell => cell.text.trim()))
}

async function testStatsPages () {
  for (const [filename, url] of [['stats.js', '/stats'], ['leagues/[slug]/stats.js', '/leagues/fixture/stats']]) {
    const page = load(path.resolve(__dirname, '../app/next/pages', filename))
    const render = async () => {
      const { props } = await page.getServerSideProps({ req: { url, query: {} } })
      const html = parse(renderToStaticMarkup(React.createElement(page.default, props)))
      assert.strictEqual(html.querySelector('h1').text, 'Fixture League Stats')
      return { html, notice: html.querySelector('section[aria-labelledby="unattributed-stats"]') }
    }

    // The away team's excess credits must not hide the home team's gap.
    setFixture([scored], [played, { ...played, player: awayPlayer }])
    const partial = await render()
    assert.match(partial.html.text, /Sample/)
    assert(partial.notice, `${url} should show the missing attribution panel`)
    assert.deepStrictEqual(teamRows(partial.notice), [['Home Team', '20', '5', '1', '75%']])

    setFixture([
      scored,
      { ...scored, _id: 'reversed', homeTeam: 'away', awayTeam: 'home', homeTeamScore: 2, awayTeamScore: 0 },
      { ...scored, _id: 'overcount', homeTeamScore: 1 },
      { ...scored, _id: 'forfeit', awayTeamForfeit: true },
      { ...scored, _id: 'incomplete', awayTeamScore: null },
      { ...scored, _id: 'placeholder', awayTeam: null },
      { ...scored, _id: 'other-league', league: 'other' }
    ], [
      played,
      { ...played, game: 'reversed', player: awayPlayer, scores: 1, assists: null },
      { ...played, game: 'overcount', scores: 3, assists: 3 },
      { ...played, game: 'incomplete' },
      { ...played, player: null, scores: 5, assists: 1 },
      { ...played, player: sharedPlayer, scores: 5, assists: 1 },
      { ...played, player: { ...player, _id: 'unrostered' }, scores: 5, assists: 1 }
    ])
    const scoped = await render()
    assert.deepStrictEqual(teamRows(scoped.notice), [['Home Team', '21', '5', '1', '76.2%'], ['Away Team', '2', '1', '2', '50%']])

    setFixture([{ ...scored, awayTeamScore: 5 }], [played, { ...played, player: awayPlayer, scores: 0, assists: 5 }])
    assert.deepStrictEqual(teamRows((await render()).notice), [['Home Team', '20', '5', '1', '75%'], ['Away Team', '5', '5', '0', '0%']])

    setFixture([scored], [])
    const noStats = await render()
    assert.deepStrictEqual(teamRows(noStats.notice), [['Home Team', '20', '20', '20', '0%']])
    assert.match(noStats.html.text, /awaiting stats/)

    setFixture([scored], [{ ...played, scores: 20 }])
    assert.deepStrictEqual(teamRows((await render()).notice), [['Home Team', '20', '0', '1', '100%']])

    setFixture([scored], [{ ...played, scores: 20, assists: 20 }])
    assert.strictEqual((await render()).notice, null)

    setFixture([{ ...scored, homeTeamScore: null, awayTeamScore: null }], [])
    assert.strictEqual((await render()).notice, null)
  }
  console.log('Stats attribution: both routes, per-team gaps, roster matching, and excluded games passed')
}

testStatsPages().catch(error => {
  console.error(error)
  process.exitCode = 1
})
