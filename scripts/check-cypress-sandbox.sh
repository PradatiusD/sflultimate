#!/bin/sh

if [ "$(curl --noproxy '*' --fail --silent --max-time 5 http://localhost:3000/__cypress_sandbox)" != 'sflultimate-cypress-sandbox' ]; then
  echo 'Cypress requires the isolated app on port 3000. Start it with npm run dev:cypress.' >&2
  exit 1
fi