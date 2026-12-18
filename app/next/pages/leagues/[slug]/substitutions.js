import { gql } from '@apollo/client'
import GraphqlClient from '../../../lib/server-graphql-client'
import { generateGatewayClientToken } from '../../../lib/payment-utils'
import { addLeagueToVariables } from '../../../lib/utils'
import LeagueUtils from '../../../lib/league-utils'
import RegisterPage from '../../../components/Register'
import { updateWithGlobalServerSideProps } from '../../../lib/global-server-side-props'
import SeoHead from '../../../components/SeoHead'
export const getServerSideProps = async (context) => {
  const variables = addLeagueToVariables(context, {})
  const results = await GraphqlClient.query({
    query: gql`
      query($leagueCriteria: LeagueWhereInput) {
        allLeagues(where: $leagueCriteria) {
          id
          title
          slug
          summary
          description
          numberOfWeeksOfPlay
          earlyRegistrationStart
          earlyRegistrationEnd
          registrationStart
          registrationEnd
          lateRegistrationStart
          lateRegistrationEnd
          pricingEarlyAdult
          pricingEarlyStudent
          pricingRegularAdult
          pricingRegularStudent
          pricingLateStudent
          pricingLateAdult
          requestShirtSize
          requestSponsorship
          requestAttendance
          finalsTournamentDescription
          finalsTournamentEndDate
          finalsTournamentStartDate
          registrationShareImage {
            publicUrl
          }
        }
        allPlayers(where: {leagues_some: $leagueCriteria}) {
          gender
        }
      }`,
    variables
  })
  const [league] = results.data.allLeagues
  if (!league) return { notFound: true }
  LeagueUtils.addLeagueStatus(league, context, true)
  league.canRegister = true
  league.pricingEarlyStudent = 10
  league.pricingRegularStudent = 10
  league.pricingLateStudent = 10
  league.pricingEarlyAdult = 10
  league.pricingRegularAdult = 10
  league.pricingLateAdult = 10

  let braintreeToken = null
  try {
    braintreeToken = await generateGatewayClientToken()
  } catch (e) {
    console.error(e)
  }
  const query = context.req.query
  const players = results.data.allPlayers
  const props = {
    league,
    braintreeToken,
    query,
    players,
    postUrl: '/api/substitutions'
  }
  await updateWithGlobalServerSideProps(props, context)
  return {
    props
  }
}

export default function LeagueSubPage (props) {
  const { league: activeLeague } = props
  const description = `Fill in the form below to sign up as a substitute player for ${activeLeague.title}. We'll reach out to you when a team needs subs!`
  return (
    <>
      <SeoHead
        title={'Play as a Sub for ' + activeLeague.title}
        description={description}
        path={`/leagues/${activeLeague.slug}/substitutions`}
        image={activeLeague.registrationShareImage?.publicUrl}
      />
      <RegisterPage {...props} />
    </>
  )
}
