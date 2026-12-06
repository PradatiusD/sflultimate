const home = { id: 'home', slug: 'home', name: 'Home Team', color: '#ffffff' }
const away = { id: 'away', slug: 'away', name: 'Away Team', color: '#ffffff' }
const games = [
  [13, 0],
  [9, 12],
  [8, 8],
  [4, null],
  [null, null],
  [13, 5, true]
].map(([homeTeamScore, awayTeamScore, homeTeamForfeit = false], index) => ({
  __typename: 'Game',
  id: `game-${index}`,
  scheduledTime: `2026-01-0${index + 1}T18:00:00Z`,
  homeTeam: home,
  awayTeam: away,
  homeTeamScore,
  awayTeamScore,
  homeTeamForfeit
}))

function visitSchedule (path) {
  cy.intercept('GET', `/_next/data/**${path}.json*`, {
    pageProps: { league: { title: 'Fixture League', slug: 'fixture-league' }, leagues: [], teams: [home, away], games, events: [] },
    __N_SSP: true
  }).as('scheduleData')
  cy.visit('/quiz')
  cy.window().its('next.router').then(router => router.push(path))
  cy.wait('@scheduleData')
  cy.contains('h1', 'Fixture League Schedule').should('be.visible')
}

const resultClasses = '.text-success, .text-danger'
const gameRow = index => cy.get(`a[href="/leagues/fixture-league/games/game-${index}"]`).closest('tr')

function expectScore (game, team, text, color) {
  gameRow(game).contains('a', team.name).parent().find('strong').should('be.visible').and('contain.text', text)
    .should($score => {
      if (color) {
        expect($score).to.have.class(color)
        const [red, green] = $score.css('color').match(/\d+/g).map(Number)
        if (color === 'text-success') expect(green).to.be.greaterThan(red)
        else expect(red).to.be.greaterThan(green)
      } else {
        expect($score).not.to.match(resultClasses)
      }
    })
}

describe('Schedule results for the selected team', () => {
  it('highlights only the selected team’s score and updates when the filter changes', () => {
    visitSchedule('/schedule')
    expectScore(0, home, '13')
    expectScore(0, away, '0')
    cy.get(`.schedule strong:is(${resultClasses})`).should('not.exist')

    cy.contains('button', home.name).click()
    cy.contains('button', home.name).should('have.attr', 'aria-pressed', 'true')
    expectScore(0, home, 'W 13', 'text-success')
    expectScore(1, home, 'L 9', 'text-danger')
    expectScore(0, away, '0')
    expectScore(2, home, '8')
    expectScore(3, home, '4')
    gameRow(4).find('strong').should('not.exist')
    gameRow(5).should('contain.text', 'forfeited').find('strong').should('not.exist')

    cy.contains('button', away.name).click()
    cy.contains('button', away.name).should('have.attr', 'aria-pressed', 'true')
    expectScore(0, away, 'L 0', 'text-danger')
    expectScore(1, away, 'W 12', 'text-success')
    expectScore(0, home, '13')

    cy.contains('button', away.name).click()
    cy.contains('button', away.name).should('have.attr', 'aria-pressed', 'false')
    cy.get(`.schedule strong:is(${resultClasses})`).should('not.exist')
    expectScore(0, away, '0')
  })

  it('shows the same results on mobile league schedules', () => {
    cy.viewport('iphone-x')
    visitSchedule('/leagues/fixture-league/schedule')
    cy.contains('button', away.name).click()
    expectScore(0, away, 'L 0', 'text-danger')
    expectScore(1, away, 'W 12', 'text-success')
    expectScore(2, away, '8')
  })
})
