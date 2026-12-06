const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })

export default function StatAttributionNotice ({ teams }) {
  if (!teams.length) return null

  return (
    <section className="alert alert-info" aria-labelledby="unattributed-stats">
      <h2 className="h5 alert-heading" id="unattributed-stats">Stats not credited to players by team</h2>
      <div className="table-responsive">
        <table
          className="table table-sm small mb-2"
          style={{
            '--bs-table-bg': 'transparent',
            '--bs-table-color': 'var(--bs-alert-color)',
            '--bs-table-border-color': 'var(--bs-alert-border-color)'
          }}
        >
          <thead>
            <tr>
              <th scope="col">Team</th>
              <th scope="col" className="text-end">Points scored</th>
              <th scope="col" className="text-end" aria-sort="descending">Uncredited scores</th>
              <th scope="col" className="text-end">Uncredited assists (est.)</th>
              <th scope="col" className="text-end">Scores credited</th>
            </tr>
          </thead>
          <tbody>
            {teams.map(({ id, name, points, scores, assists }) => (
              <tr key={id}>
                <th scope="row">{name}</th>
                <td className="text-end">{points}</td>
                <td className="text-end">{scores}</td>
                <td className="text-end">{assists}</td>
                <td className="text-end">{points > 0 ? percentFormat.format((points - scores) / points) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small mb-0">
        Scores credited is the percentage of points matched to players on the team&apos;s roster. Counts exclude forfeits and games without both teams and scores recorded. Assist estimates assume one assist per point and can include unassisted scores.
      </p>
    </section>
  )
}
