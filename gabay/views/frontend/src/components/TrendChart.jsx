// Dependency-free SVG line chart: one line per subject across the quarters that have grades.
const COLORS = ['#0f766e', '#b45309', '#4338ca', '#be123c', '#4d7c0f']
const W = 520, H = 240, L = 36, R = 16, T = 16, B = 32
const MAX = 100

const x = (q) => L + ((q - 1) * (W - L - R)) / 3

export default function TrendChart({ subjects }) {
  // The bottom of the chart follows the lowest grade (in steps of 10), but never starts above 60.
  const lowest = Math.min(...subjects.flatMap((s) => Object.values(s.quarters)))
  const min = Math.min(60, Math.floor(lowest / 10) * 10)
  const ticks = []
  for (let v = min; v <= MAX; v += 10) ticks.push(v)
  const y = (v) => T + ((MAX - Math.max(v, min)) / (MAX - min)) * (H - T - B)

  const pointsOf = (s) => Object.entries(s.quarters).map(([q, v]) => [Number(q), v])
  const label = subjects
    .map((s) => `${s.name}: ${pointsOf(s).map(([q, v]) => `Q${q} ${v}`).join(', ')}`)
    .join('. ')

  return (
    <>
      <svg className="trend-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Grade trend by subject. ${label}`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#d9dfd9" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#5b6673">{v}</text>
          </g>
        ))}
        {[1, 2, 3, 4].map((q) => (
          <text key={q} x={x(q)} y={H - 10} textAnchor="middle" fontSize="12" fill="#5b6673">Q{q}</text>
        ))}
        {subjects.map((s, i) => {
          const color = COLORS[i % COLORS.length]
          const points = pointsOf(s)
          return (
            <g key={s.name}>
              {points.length > 1 && (
                <polyline
                  points={points.map(([q, v]) => `${x(q)},${y(v)}`).join(' ')}
                  fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round"
                />
              )}
              {points.map(([q, v]) => <circle key={q} cx={x(q)} cy={y(v)} r="4" fill={color} />)}
            </g>
          )
        })}
      </svg>
      <ul className="legend">
        {subjects.map((s, i) => (
          <li key={s.name}>
            <span className="swatch" style={{ background: COLORS[i % COLORS.length] }} />
            {s.name}
          </li>
        ))}
      </ul>
    </>
  )
}
