export const beachBashDates = 'February 21–22, 2027'
export const beachBashVenue = 'Fort Lauderdale Beach'

const teamBidUrl = 'https://docs.google.com/forms/d/e/1FAIpQLScbLTF9Yqftj_k1T-5W01BebVx9jPzvgvq4fjXURdmj6Uw5Cg/viewform?usp=sharing'
const freeAgentUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSddNKkDE4-MoU1b8ovO8MyUdxbLgw1svd67Xa4dLFzNtpYIzg/viewform'

export default function BeachBashSignupButtons () {
  return (
    <>
      <a className="btn btn-primary btn-lg" target="_blank" rel="noopener noreferrer" href={teamBidUrl}>Submit a Bid</a>
      <a className="btn btn-primary btn-lg free-agent-btn" target="_blank" rel="noopener noreferrer" href={freeAgentUrl}>Free Agent Sign Up</a>
    </>
  )
}
