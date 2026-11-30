const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export default function SpendingChart({ data }) {
  const maximum = Math.max(...data.map((item) => item.total), 1);
  const points = data.map((item, index) => {
    const x = 20 + (index * 560) / Math.max(data.length - 1, 1);
    const y = 111 - (item.total / maximum) * 86;
    return { ...item, x, y };
  });
  const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
  const area = points.length
    ? `M ${points[0].x} 116 L ${points.map(({ x, y }) => `${x} ${y}`).join(" L ")} L ${points.at(-1).x} 116 Z`
    : "";
  return (
    <div className="chart-area">
      <svg
        className="activity-chart"
        viewBox="0 0 600 145"
        preserveAspectRatio="none"
        role="img"
        aria-label="Monthly payment activity"
      >
        <defs>
          <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b7f36b" stopOpacity=".48" />
            <stop offset="100%" stopColor="#b7f36b" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[25, 55, 85, 115].map((y) => (
          <line
            key={y}
            x1="0"
            x2="600"
            y1={y}
            y2={y}
            stroke="#edf0ed"
            strokeWidth="1"
          />
        ))}
        {area && <path d={area} fill="url(#activityFill)" />}
        {points.length > 1 && (
          <polyline
            points={line}
            fill="none"
            stroke="#78a944"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {points.map((point) => (
          <g key={point.month}>
            <circle
              cx={point.x}
              cy={point.y}
              r="3"
              fill="#fff"
              stroke="#78a944"
              strokeWidth="2"
            >
              <title>{`${point.month}: ${currency.format(point.total)}`}</title>
            </circle>
            <text
              x={point.x}
              y="140"
              fill="#98a2a8"
              fontSize="10"
              textAnchor="middle"
            >
              {point.month}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
