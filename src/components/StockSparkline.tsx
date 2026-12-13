interface StockSparklineProps {
  history: number[];
  isPositive: boolean;
  label?: string;
}

export function StockSparkline({
  history,
  isPositive,
  label,
}: StockSparklineProps) {
  if (history.length < 2) {
    return <div className="h-6 w-[72px] shrink-0" aria-hidden="true" />;
  }

  const width = 72;
  const height = 24;
  const padX = 2;
  const padY = 3;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const min = Math.min(...history);
  const max = Math.max(...history);
  const range = max - min > 0.0001 ? max - min : 1;

  const coords = history.map((value, idx) => {
    const x = padX + (idx / (history.length - 1)) * usableW;
    const normY = (value - min) / range;
    const y = height - padY - normY * usableH;
    return { x, y };
  });

  const polylinePoints = coords
    .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPoints = [
    `${coords[0].x.toFixed(1)},${height - 1}`,
    ...coords.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`),
    `${coords[coords.length - 1].x.toFixed(1)},${height - 1}`,
  ].join(' ');

  const strokeColor = isPositive ? '#10B981' : '#F43F5E';
  const fillColor = isPositive
    ? 'rgba(16, 185, 129, 0.16)'
    : 'rgba(244, 63, 94, 0.16)';
  const last = coords[coords.length - 1];

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      role="img"
      aria-label={label ?? 'Recent stock price trend'}
    >
      <polygon points={areaPoints} fill={fillColor} />
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polylinePoints}
      />
      <circle cx={last.x} cy={last.y} r="2" fill={strokeColor} />
    </svg>
  );
}
