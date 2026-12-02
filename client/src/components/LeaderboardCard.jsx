import { Medal, UserRound } from 'lucide-react'

function BoulderResult({ score, showAttempts }) {
  const { boulderIndex, isDisqualified, isTop, isZone, topAttempts, zoneAttempts } = score
  const status = isDisqualified ? 'dq' : isTop ? 'top' : isZone ? 'zone' : 'none'
  const label = {
    dq: 'Diskualifikasi',
    top: `Top (${topAttempts} percobaan)`,
    zone: `Zone (${zoneAttempts} percobaan)`,
    none: 'Belum ada capaian'
  }[status]
  const result = {
    dq: 'DQ',
    top: 'T',
    zone: 'Z',
    none: '–'
  }[status]

  return (
    <span className={`boulder-result boulder-result--${status}`} role={showAttempts && !isDisqualified ? 'group' : 'img'} aria-label={`Boulder ${boulderIndex}: ${label}`} title={`Boulder ${boulderIndex}: ${label}`}>
      {showAttempts && !isDisqualified ? (
        <>
          <span role="img" aria-label={`Boulder ${boulderIndex}: ${topAttempts || 0} percobaan Top`}>T {topAttempts || '–'}</span>
          <span role="img" aria-label={`Boulder ${boulderIndex}: ${zoneAttempts || 0} percobaan Zone`}>Z {zoneAttempts || '–'}</span>
        </>
      ) : result}
    </span>
  )
}

function LeaderboardCard({ climber, photo, showAttempts }) {
  const { rank, name, team, scores, totalScore } = climber
  const tops = scores.filter((score) => !score.isDisqualified && score.isTop).length
  const zones = scores.filter((score) => !score.isDisqualified && (score.isZone || score.isTop)).length

  return (
    <tr className={rank === 1 ? 'boulder-live__leader' : undefined} role="row">
      <td className="boulder-live__place" role="cell">
        <span className={`boulder-live__rank boulder-live__rank--${rank}`}>
          {rank <= 3 && <Medal size={14} aria-hidden="true" />}{rank}
        </span>
      </td>
      <th className="boulder-live__athlete" scope="row" role="rowheader">
        <span className="boulder-live__avatar">
          <UserRound size={21} aria-hidden="true" />
          {photo && <img src={photo} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true }} />}
        </span>
        <span>
          <strong>{name}</strong>
          {team && <small>{team}</small>}
        </span>
      </th>
      <td className="boulder-live__attempts" role="cell">
        <div className="boulder-live__tiles">
          {scores.map((score) => <BoulderResult key={score.boulderIndex} score={score} showAttempts={showAttempts} />)}
        </div>
      </td>
      <td className="boulder-live__totals" role="cell">
        <span className="boulder-live__mobile-label">Top / Zone </span>{tops} / {zones}
      </td>
      <td className="boulder-live__points" role="cell">{totalScore.toFixed(1)}</td>
    </tr>
  )
}

export default LeaderboardCard
