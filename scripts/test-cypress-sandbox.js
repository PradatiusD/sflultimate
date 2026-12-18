const assert = require('assert').strict
const http = require('http')
const { test } = require('node:test')
const express = require('express')
const configureExpress = require('../app/configure-express')

const sandbox = {
  NODE_ENV: 'development',
  SFL_CYPRESS_SANDBOX: '1',
  BRAINTREE_ENV: 'Sandbox',
  MONGOLAB_URI: 'mongodb://127.0.0.1:27017/sflultimate_cypress',
  SMTP_USER: '',
  SMTP_PASSWORD: '',
  SLACK_NOTIFICATION_WEBHOOK: ''
}

function configure (env) {
  const app = express()
  const original = { ...process.env }
  try {
    Object.assign(process.env, sandbox, env)
    configureExpress(app)
    return app
  } finally {
    for (const key of Object.keys(sandbox)) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  }
}

async function marker (app) {
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  try {
    return await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${server.address().port}/__cypress_sandbox`, response => {
        response.setEncoding('utf8')
        let body = ''
        response.on('data', chunk => { body += chunk })
        response.on('end', () => resolve([response.statusCode, body]))
      }).on('error', reject)
    })
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
}

test('advertises Cypress readiness only in the isolated development sandbox', async () => {
  assert.deepEqual(await marker(configure()), [200, 'sflultimate-cypress-sandbox'])
  assert.equal((await marker(configure({ SFL_CYPRESS_SANDBOX: '' })))[0], 404)
  assert.equal((await marker(configure({ NODE_ENV: 'production' })))[0], 404)
})

test('rejects Cypress mode with live payments, a shared database, or outbound notifications', () => {
  for (const env of [
    { BRAINTREE_ENV: 'Production' },
    { MONGOLAB_URI: 'mongodb://127.0.0.1:27017/sflultimate' },
    { SMTP_USER: 'sender@example.test' },
    { SLACK_NOTIFICATION_WEBHOOK: 'not-empty' }
  ]) {
    assert.throws(() => configure(env), /unsafe Cypress sandbox configuration/i)
  }
})
