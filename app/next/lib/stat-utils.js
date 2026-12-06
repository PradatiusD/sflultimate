import { gql } from '@apollo/client'
import LeagueUtils from './league-utils'
import GraphqlClient from './server-graphql-client'
import { buildPlayerUrl } from '../components/PlayerLink'
import { addLeagueToVariables } from './utils'
import { updateWithGlobalServerSideProps } from './global-server-side-props'

export async function getLeagueStats (context) {
  const variables = addLeagueToVariables(context)
  const results = await GraphqlClient.query({
    query: gql`
      query($leagueCriteria: LeagueWhereInput) {
        allLeagues(where: $leagueCriteria) {
          id
          title
          earlyRegistrationStart
          earlyRegistrationEnd
          registrationStart
          registrationEnd
          lateRegistrationStart
          lateRegistrationEnd
        },
        allPlayers(where: {leagues_some: $leagueCriteria}) {
          id
          firstName
          lastName
          gender
        }
        allTeams(where: {league: $leagueCriteria}) {
          id
          name
          color
          players {
            id
          }
        }
      }`,
    variables
  })

  const league = JSON.parse(JSON.stringify(results.data.allLeagues[0]))
  LeagueUtils.addLeagueStatus(league)
  const statsGroupedByPlayer = {}
  const awards = { Male: {}, Female: {}, Other: {} }
  const statKeysToCompare = ['assists', 'scores', 'defenses', 'overall']

  // Filter the stored foreign keys directly; Keystone relationship filters scan stats via $lookup.
  const { Game, PlayerGameStat } = global.sflKeystone.lists
  const games = await Game.adapter.model.find({
    league: { $in: results.data.allLeagues.map(league => league.id) }
  }).select('_id homeTeam awayTeam homeTeamScore awayTeamScore homeTeamForfeit awayTeamForfeit').lean()
  const stats = await PlayerGameStat.adapter.model.find({
    game: { $in: games.map(game => game._id) }
  }).select('game scores assists defenses player').populate('player', 'gender').lean()

  const rosters = new Map(results.data.allTeams.map(team => [team.id, new Set(team.players.map(player => player.id))]))
  const attributionGaps = new Map()
  for (const game of games) {
    if (game.homeTeamForfeit || game.awayTeamForfeit) continue
    if (!Number.isFinite(game.homeTeamScore) || !Number.isFinite(game.awayTeamScore)) continue
    const homeId = game.homeTeam?.toString()
    const awayId = game.awayTeam?.toString()
    if (homeId === awayId || !rosters.has(homeId) || !rosters.has(awayId)) continue
    attributionGaps.set(game._id.toString(), [
      { teamId: homeId, points: game.homeTeamScore, scores: game.homeTeamScore, assists: game.homeTeamScore },
      { teamId: awayId, points: game.awayTeamScore, scores: game.awayTeamScore, assists: game.awayTeamScore }
    ])
  }
  const playerGameStats = stats.filter(stat => stat.player).map(stat => {
    const playerId = stat.player._id.toString()
    // Player stats don't store a team. Match only players on exactly one of the two rosters.
    const matches = attributionGaps.get(stat.game.toString())?.filter(gap => rosters.get(gap.teamId).has(playerId))
    if (matches?.length === 1) {
      matches[0].scores -= stat.scores ?? 0
      matches[0].assists -= stat.assists ?? 0
    }
    return {
      scores: stat.scores ?? null,
      assists: stat.assists ?? null,
      defenses: stat.defenses ?? null,
      player: { id: playerId, gender: stat.player.gender ?? null }
    }
  })
  const teamTotals = new Map(results.data.allTeams.map(({ id, name }) => [id, { id, name, points: 0, scores: 0, assists: 0 }]))
  // Extra credits cannot fill a gap in another game or for the opposing team.
  for (const gaps of attributionGaps.values()) {
    for (const { teamId, points, scores, assists } of gaps) {
      const totals = teamTotals.get(teamId)
      totals.points += points
      totals.scores += Math.max(0, scores)
      totals.assists += Math.max(0, assists)
    }
  }
  const unattributedStatsByTeam = Array.from(teamTotals.values())
    .filter(team => team.scores || team.assists)
    .sort((a, b) => b.scores - a.scores || b.assists - a.assists || a.name.localeCompare(b.name))

  for (const stat of playerGameStats) {
    let o
    if (statsGroupedByPlayer[stat.player.id]) {
      o = statsGroupedByPlayer[stat.player.id]
      o.scores += stat.scores
      o.assists += stat.assists
      o.defenses += stat.defenses
    } else {
      statsGroupedByPlayer[stat.player.id] = stat
      o = stat
    }
    o.overall = (o.scores + o.assists + o.defenses) || 0
  }

  for (const key in statsGroupedByPlayer) {
    const stat = statsGroupedByPlayer[key]
    const gender = stat.player.gender
    for (const key of statKeysToCompare) {
      const playerStat = stat[key]
      if (stat[key] && (!awards[gender][key] || awards[gender][key] < playerStat)) {
        awards[gender][key] = playerStat
      }
    }
  }

  for (const team of results.data.allTeams) {
    for (const player of team.players) {
      if (!statsGroupedByPlayer[player.id]) {
        statsGroupedByPlayer[player.id] = {
          scores: 0,
          assists: 0,
          defenses: 0,
          overall: 0
        }
      }
      statsGroupedByPlayer[player.id].teamColor = team.color
    }
  }
  const players = JSON.parse(JSON.stringify(results.data.allPlayers)).map(function (player) {
    Object.assign(player, statsGroupedByPlayer[player.id])
    player.url = buildPlayerUrl(player)
    return player
  }).sort(function (a, b) {
    return b.overall - a.overall
  })

  const props = { league, players, statKeysToCompare, awards, playerGameStats, unattributedStatsByTeam }
  await updateWithGlobalServerSideProps(props, context)
  return { props }
}
