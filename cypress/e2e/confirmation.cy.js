const confirmationPhoto = 'img[src$="IMG_9589-optimized.jpg"]'
const highlightsVideo = 'video[aria-label="Beach Bash tournament highlights"]'

function visitConfirmation ({ leagueId, playerId, slug }, from = 'register') {
  const headers = from ? { referer: new URL(`/leagues/${slug}/${from}`, Cypress.config('baseUrl')).href } : {}
  cy.visit(`/confirmation?id=${playerId}&leagueId=${leagueId}`, { headers })
  cy.window().should((win) => {
    const [navigation] = win.performance.getEntriesByType('navigation')
    expect(new URL(navigation.name).pathname).to.equal('/confirmation')
  })
}

describe('Beach Bash on the confirmation page', () => {
  let fixtures

  before(() => {
    cy.task('seedConfirmation').then(result => { fixtures = result })
  })

  after(() => {
    cy.task('clearConfirmation')
  })

  it('invites winter registrants to build a team, sign up solo, or volunteer', () => {
    cy.viewport(320, 780)
    visitConfirmation(fixtures.winter)
    cy.contains('h1', 'Thank you Sample!').should('be.visible')
    cy.get('#beach-bash-invite').within(() => {
      cy.contains('h2', 'Beach Bash 2027').should('be.visible')
      cy.contains('February 21–22, 2027').should('be.visible')
      cy.contains('Fort Lauderdale Beach').should('be.visible')
      cy.contains('4v4 mixed').should('be.visible')
      cy.contains('a', 'Submit a Bid').should('have.attr', 'href', 'https://docs.google.com/forms/d/e/1FAIpQLScbLTF9Yqftj_k1T-5W01BebVx9jPzvgvq4fjXURdmj6Uw5Cg/viewform?usp=sharing')
      cy.contains('a', 'Free Agent Sign Up').should('have.attr', 'href', 'https://docs.google.com/forms/d/e/1FAIpQLSddNKkDE4-MoU1b8ovO8MyUdxbLgw1svd67Xa4dLFzNtpYIzg/viewform')
      cy.contains('a', 'Volunteer at Beach Bash').should('have.attr', 'href', 'mailto:sflultimate@gmail.com?subject=Beach%20Bash%202027%20Volunteering')
      cy.contains('a', 'Tournament details').should('have.attr', 'href', '/beach-bash-tournament')
    })
    cy.get('html').should(($html) => {
      expect($html[0].scrollWidth).to.be.at.most(320)
    })
  })

  it('also invites winter league substitutes', () => {
    visitConfirmation(fixtures.substitution, 'substitutions')
    cy.contains('h1', 'Thank you Sample!').should('be.visible')
    cy.contains('p', 'Registration type:').should('not.exist')
    cy.get('#beach-bash-invite').should('be.visible')
  })

  ;[{ width: 390, version: 'mobile' }, { width: 1440, version: 'desktop' }].forEach(({ width, version }) => {
    it(`shows the ${version} Beach Bash video with playback controls`, () => {
      cy.viewport(width, 900)
      visitConfirmation(fixtures.winter)
      cy.contains('p', 'Registration type: Adult').next(highlightsVideo).should('be.visible').and(($video) => {
        const video = $video[0]
        expect(video.getAttribute('poster')).to.equal('/images/beach-mixed-action.jpg')
        const [mobileSource, desktopSource] = video.querySelectorAll('source')
        expect(mobileSource.media).to.equal('(max-width: 768px)')
        expect(mobileSource.src).to.equal('https://d137pw2ndt5u9c.cloudfront.net/beach-bash-media/2026-mobile.mp4')
        expect(desktopSource.src).to.equal('https://d137pw2ndt5u9c.cloudfront.net/beach-bash-media/2026-desktop.mp4')
        // The bundled Electron runner selects the first video source even at desktop widths.
        if (Cypress.browser.name !== 'electron') {
          expect(video.currentSrc).to.equal(version === 'mobile' ? mobileSource.src : desktopSource.src)
        }
        expect(video.controls).to.equal(true)
        expect(video.autoplay).to.equal(false)
        expect(video.playsInline).to.equal(true)
        expect(video.getBoundingClientRect().width).to.be.at.most(video.parentElement.clientWidth)
      })
      cy.get(confirmationPhoto).should('not.exist')
    })
  })

  it('leaves other league confirmations unchanged', () => {
    visitConfirmation(fixtures.other)
    cy.contains('h1', 'Thank you Sample!').should('be.visible')
    cy.get(confirmationPhoto).should('be.visible')
    cy.get(highlightsVideo).should('not.exist')
    cy.get('#beach-bash-invite').should('not.exist')
  })

  it('does not bypass the confirmation referrer check', () => {
    visitConfirmation(fixtures.winter, null)
    cy.contains('h1', 'Error').should('be.visible')
    cy.get('#beach-bash-invite').should('not.exist')
  })
})
