import { useEffect } from 'react'
import GraphqlClient from '../lib/server-graphql-client'
import { gql } from '@apollo/client'
import { HeaderNavigation, socialLinks } from '../components/Navigation'
import LeagueUtils from '../lib/league-utils'
import { addLeagueToVariables } from '../lib/utils'
import { updateWithGlobalServerSideProps } from '../lib/global-server-side-props'
import fireConfetti from '../lib/confetti'
import SeoHead from '../components/SeoHead'
import BeachBashSignupButtons, { beachBashDates, beachBashVenue } from '../components/BeachBashSignupButtons'
import BeachBashVideo from '../components/BeachBashVideo'

export const getServerSideProps = async (context) => {
  const variables = addLeagueToVariables(context)

  const results = await GraphqlClient.query({
    query: gql`
      query($leagueCriteria: LeagueWhereInput) {
        allLeagues(where:$leagueCriteria) {
          id
          title
          slug
          earlyRegistrationStart
          earlyRegistrationEnd
          registrationStart
          registrationEnd
          lateRegistrationStart
          lateRegistrationEnd
        }
        allPlayers(where: {id: "${context.query.id}"}) {
          id
          firstName
          lastName
          email
          registrationLevel
          shirtSize
        }
        allPlayerSubstitutions(where: {id: "${context.query.id}"}) {
          id
          firstName
          lastName
          email
        }
      }`,
    variables
  })

  const league = JSON.parse(JSON.stringify(results.data.allLeagues[0]))
  LeagueUtils.addLeagueStatus(league)

  const referer = context.req.headers.referer || null
  const props = {
    league,
    referer,
    player: results.data.allPlayers[0] || results.data.allPlayerSubstitutions[0] || null
  }
  await updateWithGlobalServerSideProps(props, context)
  return {
    props
  }
}

export default function ConfirmationPage (props) {
  const { league, referer, player, leagues } = props
  const isWinterBeachLeague = league.slug === 'winter-beach-league-2027'
  const parsedURL = referer ? new URL(referer) : null
  const validPathNames = [
    '/register-team',
    '/leagues/' + league.slug + '/register',
    '/leagues/' + league.slug + '/substitutions'
  ]
  const hasValidReferer = parsedURL && validPathNames.includes(parsedURL.pathname)

  useEffect(() => {
    if (hasValidReferer) {
      fireConfetti()
    }
  }, [hasValidReferer])

  function ErrorState () {
    return (
      <>
        <HeaderNavigation leagues={leagues} />
        <div className="container">
          <h1>Error</h1>
          <p>The referrer for this request was not valid.</p>
        </div>
      </>
    )
  }

  if (!referer) {
    return <ErrorState />
  }
  if (!hasValidReferer) {
    return <ErrorState />
  }

  return <>
    <SeoHead
      title={`Your Order for ${league.title} is Confirmed!`}
      description={`Registration confirmation for ${league.title}.`}
      path="/confirmation"
      noindex
      image={false}
    />
    <HeaderNavigation leagues={leagues} />
    {!isWinterBeachLeague && (
      <img src="https://d137pw2ndt5u9c.cloudfront.net/keystone/67bbc3865bfcdf00289f58a1-IMG_9589-optimized.jpg" className="img-fluid" alt="" style={{
        maxHeight: '480px',
        margin: '1rem auto',
        borderRadius: '1rem',
        display: 'block'
      }}/>
    )}
    <div className={isWinterBeachLeague ? 'container pt-4' : 'container'}>
      <div className="row">
        <div className="col-md-12">
          <div className="text-center">
            <h1>Thank you {player.firstName}!</h1>
            <p className="lead">We&apos;ve successfully received your payment!</p>
          </div>
          <p>Please check your email at <strong>{player.email}</strong> for a confirmation email.</p>
          {player.registrationLevel && <p>Registration type: <strong>{player.registrationLevel}</strong></p>}
          {isWinterBeachLeague && (
            <BeachBashVideo
              controls
              className="d-block w-100 mx-auto rounded mb-4 bg-dark"
              style={{ maxWidth: '40rem', maxHeight: '28rem', objectFit: 'contain' }}
            />
          )}
          {player.shirtSize && player.shirtSize !== 'NA' && <p>Jersey: <strong>{player.registrationLevel === 'Adult' ? 'Added' : 'Included'} (size {player.shirtSize})</strong></p>}
          {isWinterBeachLeague && (
            <section id="beach-bash-invite" aria-labelledby="beach-bash-invite-title" className="alert alert-info my-4 p-3 p-md-4">
              <h2 id="beach-bash-invite-title">Keep the sand season going at Beach Bash 2027</h2>
              <p className="fw-bold">{beachBashDates} · {beachBashVenue}</p>
              <p>Round up your league friends for two days of 4v4 mixed beach ultimate (2:2), with pool play, bracket games, and a tournament party on the first night.</p>
              <p><strong>Captain a team:</strong> Grab your friends and submit a bid. Coming solo? Sign up as a free agent and we&apos;ll do our best to find you a team.</p>
              <p><strong>Help make Beach Bash happen:</strong> Not planning to play? Volunteer and be part of the crew that puts on the tournament.</p>
              <div className="d-flex flex-wrap gap-2 mb-3">
                <BeachBashSignupButtons />
                <a className="btn btn-outline-primary btn-lg" href="mailto:sflultimate@gmail.com?subject=Beach%20Bash%202027%20Volunteering">Volunteer at Beach Bash</a>
              </div>
              <a href="/beach-bash-tournament">Tournament details</a>
            </section>
          )}
          <p>Feel free to <strong>share the joy</strong> of having signed up to play! Also don&apos;t forget to follow us on social media!</p>
          <div className="social-icon-links mb-4">
            {socialLinks.map((link) => (
              <a
                key={link.key}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={link.label}
                title={link.label}
              >
                <i className={`fa ${link.iconClassName}`} aria-hidden="true"></i>
              </a>
            ))}
          </div>
        </div>
      </div>
      <h2>Frequently Asked Questions</h2>
      <p><strong>How will teams be picked and will we have time to practice/get to know each other before the first
        game?</strong></p>
      <p>Teams are picked via a draft. Captains meet right after registration closes and pick teams, trying to balance
        each team with new and experienced players as well as to make sure teams have an even gender balance.</p>

      <p><strong>Do people typically wear cleats? If so, what type? If you have recommendations for specific pairs, that
        would be great since my old ones are toast.</strong></p>
      <p>Yes, people wear cleats. Some like soccer cleats, others like lacrosse, and a few wear football cleats, it
        really just depends on what feels right for your feet.</p>

      <p><strong>Will there be a schedule released?</strong></p>
      <p>Schedules are released after the draft, because at that point we define how many teams will be playing. Right
        now we will be close to the boundary between 4 and 6 teams.</p>

      <p><strong>Regarding COVID, do people typically wear masks when not playing (on the sideline). Just wondering if
        there are any policies or recommendations to wear masks. Good either way, just want to know what’s
        expected.</strong></p>
      <p>People generally do not wear masks. We do ask however that if you are sick or not feeling well to let your
        captains know and not attend for risk of impacting others.</p>

      <p><strong>Is there anything else I should know as a new person starting in this league?</strong></p>
      <p>If possible try to play some pick up before attending league so that you can get a feel for how people play.
        That will give you a feel of how people play in the area. If you are not sure on where to find pick up, then
        visit <a href="https://www.sflultimate.com/pickups" target="_blank">https://www.sflultimate.com/pickups</a>.</p>
      <p>I also recommend that you skim through the rules as they sometimes change <a
        href="https://usaultimate.org/rules/" target="_blank">https://usaultimate.org/rules/</a>.</p>
      <p>Note that even experienced players forget to check these rules, but knowledge of them helps clear up awkward
        confusions, and allows you to make confident assessments of what happens during a foul.</p>
    </div>
  </>
}
