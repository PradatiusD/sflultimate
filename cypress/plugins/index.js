const http = require('http')
const { mongo, Types } = require('mongoose')

const sandboxUri = 'mongodb://127.0.0.1:27017/sflultimateV5_cypress'

async function requireSandbox (baseUrl) {
  const url = new URL('/__cypress_sandbox', baseUrl)
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('Confirmation fixtures require a local Cypress sandbox. Run Cypress on the same machine as npm run dev:cypress.')
  }

  try {
    await new Promise((resolve, reject) => {
      const request = http.get(url, { timeout: 5000 }, (response) => {
        if (response.statusCode !== 200) {
          response.resume()
          reject(new Error(`HTTP ${response.statusCode}`))
          return
        }
        let body = ''
        response.setEncoding('utf8')
        response.on('data', chunk => { body += chunk })
        response.on('error', reject)
        response.on('end', () => {
          if (body === 'sflultimate-cypress-sandbox') resolve()
          else reject(new Error('unexpected sandbox marker'))
        })
      })
      request.on('timeout', () => request.destroy(new Error('request timed out')))
      request.on('error', reject)
    })
  } catch (error) {
    throw new Error(`Cypress sandbox not ready at ${url.origin} (${error.message}). Stop the regular dev server and start npm run dev:cypress before running this spec.`)
  }
}

async function withSandboxDb (callback) {
  const client = await mongo.MongoClient.connect(sandboxUri, { useUnifiedTopology: true })
  try {
    return await callback(client.db())
  } finally {
    await client.close()
  }
}

module.exports = (on, config) => {
  const fixtures = []
  let registrationLeagueId

  function record (collection, fields) {
    const document = { _id: new Types.ObjectId(), ...fields }
    fixtures.push({ collection, document })
    return document._id.toString()
  }

  async function removeFixtures (db) {
    if (registrationLeagueId) {
      const joins = db.collection('player_leagues_manies')
      const filter = { League_right_id: registrationLeagueId }
      const playerIds = await joins.distinct('Player_left_id', filter)
      await joins.deleteMany(filter)
      await db.collection('players').deleteMany({ _id: { $in: playerIds } })
      await db.collection('playersubstitutions').deleteMany({ league: registrationLeagueId })
      registrationLeagueId = null
    }
    for (const { collection, document } of fixtures) {
      const records = db.collection(collection)
      const filter = { _id: document._id }
      await records.deleteOne(filter)
      if (await records.findOne(filter)) throw new Error(`Could not remove confirmation fixture from ${collection}`)
    }
    fixtures.length = 0
    return null
  }

  on('task', {
    async seedRegistration (period) {
      await requireSandbox(config.baseUrl)
      return withSandboxDb(async db => {
        registrationLeagueId = new Types.ObjectId()
        const slug = `cypress-league-${registrationLeagueId}`
        const window = period === 'late' ? 'lateRegistration' : 'registration'
        const now = Date.now()
        const league = {
          _id: registrationLeagueId,
          slug,
          title: 'Cypress League 2026',
          isActive: true,
          requestShirtSize: true,
          requestAttendance: true,
          jerseyCost: 10,
          numberOfWeeksOfPlay: 8,
          [`${window}Start_utc`]: new Date(now - 86400000),
          [`${window}Start_offset`]: '+00:00',
          [`${window}End_utc`]: new Date(now + 86400000),
          [`${window}End_offset`]: '+00:00',
          pricingRegularAdult: 50,
          pricingRegularStudent: 40,
          pricingLateAdult: 60,
          pricingLateStudent: 50,
          pricingLateFirstTimePlayer: 40
        }
        await db.collection('leagues').insertOne(league)
        fixtures.push({ collection: 'leagues', document: league })
        return slug
      })
    },
    clearFixtures () {
      return fixtures.length ? withSandboxDb(removeFixtures) : null
    },
    async seedStatEditor () {
      await requireSandbox(config.baseUrl)
      return withSandboxDb(async db => {
        const leagueSlug = `cypress-stats-${new Types.ObjectId()}`
        const date = '2026-10-10'
        const id = (collection, fields) => new Types.ObjectId(record(collection, fields))
        const league = id('leagues', { title: 'Cypress Stats League 2026', slug: leagueSlug })
        const player = id('players', { firstName: 'Test', lastName: 'Player', name: 'Test Player' })
        const homeTeam = id('teams', { name: 'Home', slug: 'home', color: '#0000ff', league })
        const awayTeam = id('teams', { name: 'Away', slug: 'away', color: '#ff0000', league })
        record('team_players_manies', { Team_left_id: homeTeam, Player_right_id: player })
        const gameId = record('games', { league, homeTeam, awayTeam, scheduledTime_utc: new Date(`${date}T16:00:00Z`), scheduledTime_offset: '-04:00' })
        for (const { collection, document } of fixtures) await db.collection(collection).insertOne(document)
        return { leagueSlug, date, gameId, teamId: homeTeam.toString() }
      })
    },
    async seedConfirmation () {
      await requireSandbox(config.baseUrl)
      return withSandboxDb(async (db) => {
        await removeFixtures(db)
        // The confirmation loader reads the league and player independently by ID.
        const player = { firstName: 'Sample', lastName: 'Player', name: 'Sample Player', email: 'player@example.test' }
        const winter = { title: 'Winter Beach League 2027', slug: 'winter-beach-league-2027' }
        const other = { title: 'Confirmation Test League 2026', slug: 'confirmation-test-league-2026' }
        const winterId = record('leagues', winter)
        const scenarios = {
          winter: { slug: winter.slug, leagueId: winterId, playerId: record('players', { ...player, registrationLevel: 'Adult' }) },
          substitution: { slug: winter.slug, leagueId: winterId, playerId: record('playersubstitutions', player) },
          other: { slug: other.slug, leagueId: record('leagues', other), playerId: record('players', { ...player, registrationLevel: 'Adult' }) }
        }

        try {
          for (const { collection, document } of fixtures) {
            await db.collection(collection).insertOne(document)
          }
          return scenarios
        } catch (error) {
          await removeFixtures(db)
          throw error
        }
      })
    },
    clearConfirmation () {
      return fixtures.length ? withSandboxDb(removeFixtures) : null
    }
  })
}
