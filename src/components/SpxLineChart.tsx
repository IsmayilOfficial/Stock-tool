import { useEffect, useRef } from 'react';

interface SpxLineChartProps {
  prices: number[];
  isPositive: boolean;
  alertThreshold?: number | null;
}

export function SpxLineChart({
  prices,
  isPositive,
  alertThreshold,
}: SpxLineChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || prices.length < 2) return;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(rect.width, 200);
      const height = 160;
      const dpr = window.devicePixelRatio || 1;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const rawMin = Math.min(...prices);
      const rawMax = Math.max(...prices);
      const rawRange = rawMax - rawMin > 0.01 ? rawMax - rawMin : 1;
      const latestPrice = prices[prices.length - 1];

      const showAlertOnChart =
        typeof alertThreshold === 'number' &&
        Number.isFinite(alertThreshold) &&
        Math.abs(alertThreshold - latestPrice) <= Math.max(rawRange * 2.5, 30);

      const minPrice = showAlertOnChart
        ? Math.min(rawMin, alertThreshold)
        : rawMin;
      const maxPrice = showAlertOnChart
        ? Math.max(rawMax, alertThreshold)
        : rawMax;
      const range = maxPrice - minPrice > 0.01 ? maxPrice - minPrice : 1;

      // Subtle midpoint reference line
      ctx.beginPath();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.moveTo(0, height * 0.5);
      ctx.lineTo(width, height * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      const stepX = width / (prices.length - 1);
      const padY = height * 0.1;
      const usableH = height * 0.8;

      const points = prices.map((price, index) => {
        const x = index * stepX;
        const normalizedY = (price - minPrice) / range;
        const y = height - (normalizedY * usableH + padY);
        return { x, y };
      });

      const strokeColor = isPositive ? '#10B981' : '#F43F5E';
      const fillColor = isPositive
        ? 'rgba(16, 185, 129, 0.16)'
        : 'rgba(244, 63, 94, 0.16)';

      // Subtle area fill under line
      ctx.beginPath();
      points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.lineTo(points[points.length - 1].x, height);
      ctx.lineTo(points[0].x, height);
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();

      // Main line stroke
      ctx.beginPath();
      points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Optional SPX price alert threshold line
      if (showAlertOnChart && typeof alertThreshold === 'number') {
        const alertNormY = (alertThreshold - minPrice) / range;
        const alertY = height - (alertNormY * usableH + padY);
        ctx.beginPath();
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.moveTo(0, alertY);
        ctx.lineTo(width, alertY);
        ctx.stroke();
        ctx.setLineDash([]);

        const labelText = `Alert ${alertThreshold.toFixed(2)}`;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        const textWidth = ctx.measureText(labelText).width;
        const labelX = Math.max(4, width - textWidth - 10);
        const labelY = alertY > 22 ? alertY - 6 : alertY + 14;
        ctx.fillStyle = '#FBBF24';
        ctx.fillText(labelText, labelX, labelY);
      }

      // Latest price endpoint dot
      const last = points[points.length - 1];
      ctx.beginPath();
      ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = strokeColor;
      ctx.fill();
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => observer.disconnect();
  }, [prices, isPositive, alertThreshold]);

  if (prices.length < 2) {
    return (
      <div className="flex h-40 items-center justify-center rounded-lg border border-[#1E293B] bg-[#0A0E14] text-xs text-[#94A3B8]">
        Intraday session points unavailable.
      </div>
    );
  }

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  return (
    <div ref={containerRef} className="w-full">
      <canvas ref={canvasRef} className="block w-full" aria-label="SPX intraday line chart" />
      <div className="mt-2 flex items-center justify-between text-xs text-[#94A3B8] font-mono-num">
        <span>Range low: {minPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        <span>Intraday session ({prices.length} pts)</span>
        <span>Range high: {maxPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </div>
    </div>
  );
}
