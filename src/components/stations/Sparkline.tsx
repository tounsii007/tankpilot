interface SparklineProps {
  data: number[]
  width?: number
  height?: number
  color?: string
  fillOpacity?: number
}

export function Sparkline({
  data,
  width = 80,
  height = 24,
  color = 'oklch(0.82 0.16 200)',
  fillOpacity = 0.15,
}: SparklineProps) {
  if (data.length < 2) return null

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const step = width / (data.length - 1)

  const points = data.map((v, i) => {
    const x = i * step
    const y = height - 2 - ((v - min) / range) * (height - 4)
    return [x, y] as const
  })

  const path = points.map(([x, y], i) => (i === 0 ? `M ${x},${y}` : `L ${x},${y}`)).join(' ')
  const areaPath = `${path} L ${width},${height} L 0,${height} Z`

  const lastIdx = points.length - 1
  const [lastX, lastY] = points[lastIdx]

  const trend = data[data.length - 1] - data[0]
  const lineColor =
    trend < 0 ? 'oklch(0.74 0.18 155)' :
    trend > 0 ? 'oklch(0.65 0.24 25)' :
    color

  return (
    <svg width={width} height={height} className="overflow-visible">
      <defs>
        <linearGradient id={`spark-${Math.round(data[0] * 1000)}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"  stopColor={lineColor} stopOpacity={fillOpacity * 2} />
          <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${Math.round(data[0] * 1000)})`} />
      <path d={path} stroke={lineColor} strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r={2} fill={lineColor} />
    </svg>
  )
}
