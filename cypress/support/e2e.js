// ***********************************************************
// This example support/index.js is processed and
// loaded automatically before your test files.
//
// This is a great place to put global configuration and
// behavior that modifies Cypress.
//
// You can change the location of this file or turn off
// automatically serving support files with the
// 'supportFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/configuration
// ***********************************************************

// Import commands.js using ES2015 syntax:
import './commands'

if (/^(register[.-]|substitution-payment\.|beach-bash\.)/.test(Cypress.spec.name)) {
  before(() => {
    const period = Cypress.spec.name === 'register-payment-late.cy.js' ? 'late' : 'regular'
    cy.task('seedRegistration', period).then(slug => Cypress.env('registrationLeagueSlug', slug))
  })
  after(() => cy.task('clearFixtures'))
}

// Alternatively you can use CommonJS syntax:
// require('./commands')
