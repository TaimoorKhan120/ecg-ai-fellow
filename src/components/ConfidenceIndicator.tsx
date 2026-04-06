interface Props {
  confidence: number;
  quality: string;
}

const labels: Record<number, string> = {
  1: 'Very Low',
  2: 'Low',
  3: 'Moderate',
  4: 'High',
  5: 'Excellent',
};

const colors: Record<number, string> = {
  1: 'bg-critical-500',
  2: 'bg-warning-500',
  3: 'bg-yellow-400',
  4: 'bg-success-500',
  5: 'bg-success-600',
};

const textColors: Record<number, string> = {
  1: 'text-critical-600',
  2: 'text-warning-600',
  3: 'text-yellow-600',
  4: 'text-success-600',
  5: 'text-success-700',
};

export default function ConfidenceIndicator({ confidence, quality }: Props) {
  const label = labels[confidence] ?? 'Unknown';
  const barColor = colors[confidence] ?? 'bg-slate-400';
  const tColor = textColors[confidence] ?? 'text-slate-600';

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-slate-500">AI Confidence</span>
        <span className={`text-xs font-bold ${tColor}`}>
          {confidence}/5 — {label}
        </span>
      </div>

      {/* Bar */}
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className={`h-2 flex-1 rounded-full transition-all ${
              i <= confidence ? barColor : 'bg-slate-100'
            }`}
          />
        ))}
      </div>

      <p className="text-xs text-slate-400 mt-2">
        Image quality: <span className="font-medium capitalize">{quality}</span>
      </p>
    </div>
  );
}
