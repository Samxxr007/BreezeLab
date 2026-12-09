import { useMemo } from 'react';

interface Props {
  values: Float64Array;
  nx: number;
  ny: number;
  unit: string;
  signed?: boolean;
  vectors?: { x: Float64Array; y: Float64Array };
  selected?: { col: number; row: number } | null;
  onSelect?: (point: { col: number; row: number }) => void;
}

/** Sample the real computational field for a lightweight, clickable overview. */
export function FieldPreview({ values, nx, ny, unit, signed, vectors, selected, onSelect }: Props) {
  const max = useMemo(() => values.reduce((m, v) => Math.max(m, Math.abs(v)), 0), [values]);
  const cols = Math.min(nx, 32), rows = Math.min(ny, 24);
  const cells = Array.from({ length: cols * rows }, (_, i) => {
    const x = i % cols, y = Math.floor(i / cols);
    const col = Math.min(nx - 1, Math.floor((x + .5) * nx / cols));
    const row = Math.min(ny - 1, Math.floor((y + .5) * ny / rows));
    const value = values[row * nx + col] ?? 0;
    return { x, y, col, row, value };
  });
  const color = (v: number) => {
    const a = max ? Math.min(1, Math.abs(v) / max) : 0;
    return a < 1e-8 ? '#E9F1FA' : v < 0 && signed ? `rgba(180,77,44,${.15 + a * .85})` : `rgba(0,101,140,${.12 + a * .88})`;
  };
  return <div className="space-y-2">
    <svg viewBox={`0 0 ${cols * 12} ${rows * 12}`} className="w-full max-h-[338px] rounded border border-[#C9DAEB] bg-[#E9F1FA]" role="img" aria-label="Computed field, north up">
      {cells.map(c => <rect key={`${c.x}-${c.y}`} x={c.x*12} y={(rows-1-c.y)*12} width={12} height={12} fill={color(c.value)} stroke="#fff" strokeWidth=".2" onClick={() => onSelect?.({col:c.col,row:c.row})} className={onSelect ? 'cursor-crosshair' : undefined}><title>{`Cell (${c.col}, ${c.row}): ${c.value.toExponential(3)} ${unit}`}</title></rect>)}
      {vectors && cells.filter(c => c.x % 4 === 2 && c.y % 4 === 2).map(c => {
        const i = c.row * nx + c.col, vx = vectors.x[i], vy = vectors.y[i], mag = Math.hypot(vx,vy);
        if (!mag) return null;
        const x = c.x*12+6, y=(rows-1-c.y)*12+6, angle=Math.atan2(-vy,vx)*180/Math.PI;
        return <g key={i} transform={`translate(${x} ${y}) rotate(${angle})`} pointerEvents="none" stroke="#17324D" strokeWidth="1.3" fill="none"><path d="M-7 0H7L3 -3M7 0L3 3"/></g>;
      })}
      {selected && <rect x={Math.min(cols-1,Math.floor(selected.col*cols/nx))*12} y={(rows-1-Math.min(rows-1,Math.floor(selected.row*rows/ny)))*12} width="12" height="12" fill="none" stroke="#17324D" strokeWidth="2" pointerEvents="none"/>}
    </svg>
    <div className="flex items-center justify-between gap-3 text-xs text-[#516984]"><span>{signed ? (-max).toExponential(2) : '0'}</span><div className="h-2 flex-1 rounded" style={{background:signed?'linear-gradient(90deg,#B44D2C,#E9F1FA,#00658C)':'linear-gradient(90deg,#E9F1FA,#00658C)'}}/><span>{max.toExponential(2)} {unit}</span></div>
    <p className="text-xs text-[#516984]">{max === 0 ? 'The field is zero for the current conditions.' : 'Sampled from the current numerical grid; north is up.'}</p>
  </div>;
}
