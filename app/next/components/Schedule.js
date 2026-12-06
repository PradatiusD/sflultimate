import { showDate, showHourMinute, showWeekday } from '../lib/utils'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { buildTeamUrl } from '../lib/team-utils'
import { buildGameUrl } from '../lib/game-url'
import styles from './Schedule.module.css'

export const Schedule = function (props) {
  const { league, games, teams, events } = props

  const finalsStartDate = league.finalsTournamentStartDate && new Date(league.finalsTournamentStartDate)

  const gamesAndEvents = games.concat(events)
  gamesAndEvents.sort((a, b) => {
    return new Date(a.startTime || a.scheduledTime).getTime() - new Date(b.startTime || b.scheduledTime).getTime()
  })
  const [activeGames, setActiveGames] = useState(gamesAndEvents)
  const [selectedTeamId, setSelectedTeamId] = useState(null)
  const scheduleRef = useRef(null)
  const entries = finalsStartDate
    ? activeGames.concat({ __typename: 'Finals', startTime: league.finalsTournamentStartDate, location: league.finalsTournamentLocation })
    : activeGames
  const dateGroups = new Map()
  entries.slice().sort((a, b) => {
    return new Date(a.startTime || a.scheduledTime) - new Date(b.startTime || b.scheduledTime)
  }).forEach(entry => {
    const time = entry.startTime || entry.scheduledTime
    const date = showDate(time)
    if (!dateGroups.has(date)) dateGroups.set(date, { time, times: new Map() })
    const times = dateGroups.get(date).times
    const timeLabel = showHourMinute(time)
    if (!times.has(timeLabel)) times.set(timeLabel, [])
    times.get(timeLabel).push(entry)
  })
  const today = new Date(showDate(new Date()))
  const dates = Array.from(dateGroups.keys())
  const todayDate = dates.find(date => new Date(date) >= today) || dates[dates.length - 1]
  const jumpToToday = useCallback(() => {
    if (!todayDate) return
    const target = Array.from(scheduleRef.current.querySelectorAll('[data-schedule-date]'))
      .find(element => element.dataset.scheduleDate === todayDate && element.getClientRects().length)
    target?.scrollIntoView({ block: 'start' })
  }, [todayDate])

  useEffect(() => {
    const jumpFromHash = () => {
      if (window.location.hash === '#today') jumpToToday()
    }
    jumpFromHash()
    window.addEventListener('hashchange', jumpFromHash)
    return () => window.removeEventListener('hashchange', jumpFromHash)
  }, [jumpToToday])
  return (
    <>
      <div className="container">
        <div className="schedule">
          <section>
            <h1>{league.title} Schedule</h1>
            <p className="lead">Pick your team to filter the schedule.</p>
            <div className="d-flex flex-wrap gap-2 mb-3" aria-label="Filter schedule by team">
              {
                teams.map(team => {
                  return (
                    <button
                      type="button"
                      className={`btn rounded-pill ${styles.teamFilter}`}
                      key={team.id}
                      style={{ borderColor: team.color }}
                      aria-pressed={selectedTeamId === team.id}
                      onClick={() => {
                        const isSelected = selectedTeamId === team.id
                        setSelectedTeamId(isSelected ? null : team.id)
                        const filteredGames = games.filter((game) => {
                          return game.homeTeam?.id === team.id || game.awayTeam?.id === team.id
                        })
                        setActiveGames(isSelected ? gamesAndEvents : filteredGames)
                      }}
                    >{team.name}</button>
                  )
                })
              }
              <button type="button" className="btn btn-outline-secondary rounded-pill px-3" onClick={jumpToToday} disabled={!dateGroups.size}>
                Jump to today
              </button>
            </div>
            <div ref={scheduleRef} className={`table-responsive ${styles.entries}`}>
              <table className="table table-striped table-bordered">
                <thead>
                <tr>
                  <th>Date</th>
                  <th>Weekday</th>
                  <th>Time</th>
                  <th>Matchup / Event Name</th>
                  <th>Location</th>
                  <th>Preview/Recap</th>
                </tr>
                </thead>
                <tbody style={{ whiteSpace: 'nowrap' }}>
                {
                  Array.from(dateGroups, ([date, group]) => (
                    <Fragment key={date}>
                      <tr data-schedule-date={date} className={`${styles.dateHeading} d-md-none`}>
                        <th colSpan={6}><h2 className="h5 mb-0">{showWeekday(group.time)}, {date}</h2></th>
                      </tr>
                      {Array.from(group.times, ([time, timeEntries]) => (
                        <Fragment key={time}>
                          <tr className={`${styles.timeHeading} d-md-none`}>
                            <th colSpan={6}><h3 className="h6 mb-0">{time}</h3></th>
                          </tr>
                          {timeEntries.slice().sort((a, b) => {
                            const aLocation = typeof a.location === 'string' ? a.location : a.location?.name || ''
                            const bLocation = typeof b.location === 'string' ? b.location : b.location?.name || ''
                            if (!aLocation) return bLocation ? 1 : 0
                            if (!bLocation) return -1
                            return aLocation.localeCompare(bLocation, 'en', { numeric: true, sensitivity: 'base' })
                          }).map((gameOrEvent) => {
                            if (gameOrEvent.__typename === 'Finals') {
                              return (
                            <tr key="finals" data-schedule-date={date}>
                              <td>{showDate(finalsStartDate)}</td>
                              <td></td>
                              <td>{showHourMinute(finalsStartDate)} - {showHourMinute(league.finalsTournamentEndDate)}</td>
                              <td style={{ maxWidth: '529px' }}>
                                <div dangerouslySetInnerHTML={{ __html: league.finalsTournamentDescription }}></div>
                                {league.finalsTournamentEndDate && <small className="d-md-none">Ends at {showHourMinute(league.finalsTournamentEndDate)}</small>}
                              </td>
                              <td>{league.finalsTournamentLocation?.name}</td>
                            </tr>
                              )
                            }
                            const game = gameOrEvent.__typename === 'Game' ? gameOrEvent : null
                            const event = !game ? gameOrEvent : null
                            if (game) {
                              const inPast = new Date(gameOrEvent.scheduledTime).getTime() < Date.now()
                              const hasTeams = gameOrEvent.homeTeam && gameOrEvent.awayTeam
                              const showGameName = gameOrEvent.showNameOnSchedule || !hasTeams
                              const locationName = game.location?.name || ''
                              const locationParts = locationName.match(/^(.*?)\s+(Field\s+#?[\w-]+)$/i)
                              const venueName = locationParts ? locationParts[1].replace(/\s*[-–—]$/, '') : locationName
                              const fieldName = locationParts?.[2]
                              const LocationTag = game.location?.mapsLocationUrl ? 'a' : 'span'
                              return (
                        <tr key={game.id} data-schedule-date={date} className={`${styles.gameCard} ${inPast ? 'text-muted' : ''}`}>
                          <td>{showDate(game.scheduledTime)}</td>
                          <td>{showWeekday(game.scheduledTime)}</td>
                          <td>{showHourMinute(game.scheduledTime)}</td>
                          <td>
                            {
                              showGameName && <div>{game.name}</div>
                            }
                            {
                              hasTeams && (
                                <div className="d-grid gap-2">
                                  {[
                                    { team: game.homeTeam, score: game.homeTeamScore },
                                    { team: game.awayTeam, score: game.awayTeamScore }
                                  ].map(({ team, score }) => {
                                    const showScore = Number.isFinite(score) && !game.homeTeamForfeit && !game.awayTeamForfeit
                                    const opponentScore = team.id === game.homeTeam.id ? game.awayTeamScore : game.homeTeamScore
                                    let result
                                    if (showScore && team.id === selectedTeamId && Number.isFinite(opponentScore) && score !== opponentScore) {
                                      result = score > opponentScore ? 'Win' : 'Loss'
                                    }
                                    return (
                                      <div key={team.id} className={styles.teamRow}>
                                        <a href={buildTeamUrl(league, team)}>
                                          <span className={styles.teamDot} style={{ backgroundColor: team.color }} aria-hidden="true"></span>
                                          <span>{team.name}</span>
                                        </a>
                                        {showScore && (
                                          <strong className={result && (result === 'Win' ? 'text-success' : 'text-danger')}>
                                            <span className="visually-hidden">{result ? `${result}. ` : ''}Score: </span>
                                            {result && <span aria-hidden="true">{result[0]} </span>}
                                            {score}
                                          </strong>
                                        )}
                                      </div>
                                    )
                                  })}
                                </div>
                              )
                            }
                            {
                              game.homeTeamForfeit && (
                                <span>
                                  <br/> <a href={buildTeamUrl(league, game.homeTeam)}>{game.homeTeam.name}</a> forfeited
                                </span>
                              )
                            }
                            {
                              game.awayTeamForfeit && (
                                <span>
                                  <br/> <a href={buildTeamUrl(league, game.awayTeam)}>{game.awayTeam.name}</a> forfeited
                                </span>
                              )
                            }
                          </td>
                          <td>
                            {locationName && (
                              <LocationTag
                                className={styles.location}
                                href={game.location.mapsLocationUrl || undefined}
                                target={game.location.mapsLocationUrl ? '_blank' : undefined}
                                rel={game.location.mapsLocationUrl ? 'noopener noreferrer' : undefined}
                              >
                                <span>
                                  <span>{venueName}</span>
                                  {fieldName && <span className={styles.fieldName}> {fieldName}</span>}
                                </span>
                              </LocationTag>
                            )}
                          </td>
                          <td className={styles.gameActions}>
                            {game.location?.mapsLocationUrl && (
                              <a
                                className={`${styles.mapAction} d-inline-flex d-md-none`}
                                href={game.location.mapsLocationUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Open in Google Maps <span aria-hidden="true">↗</span>
                              </a>
                            )}
                            {hasTeams && (
                              <a className={styles.gameAction} href={buildGameUrl(league, game)}>
                                {inPast ? 'Recap' : 'Preview'} <span aria-hidden="true">↗</span>
                              </a>
                            )}
                          </td>
                        </tr>
                              )
                            }

                            const eventUrl = '/events/' + event.slug
                            return (
                      <tr key={event.id} data-schedule-date={date} style={{ verticalAlign: 'middle' }}>
                        <td>{showDate(event.startTime)}</td>
                        <td>{showWeekday(event.startTime)}</td>
                        <td>{showHourMinute(event.startTime)}</td>
                        <td>
                          <div className="d-flex">
                            {
                              event.image && (
                                <a href={eventUrl} target="_blank">
                                  <img className="rounded-circle me-2" src={event.image.publicUrl} alt={event.name + ' image'} style={{ width: '50px', height: '50px', objectFit: 'cover', display: 'inline' }} />
                                </a>
                              )
                            }
                            <div className="d-inline">
                              <span className="badge text-bg-primary">{event.category || 'Event'}</span><br/>
                              <a href={eventUrl} target="_blank">
                                {event.name}
                              </a>
                            </div>
                          </div>
                        </td>
                        <td>{event.location}</td>
                        <td><a target="_blank" href={eventUrl}>More Information</a></td>
                      </tr>
                            )
                          })}
                        </Fragment>
                      ))}
                    </Fragment>
                  ))
                }
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
