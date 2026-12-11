import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import AppIcon from './AppIcon.jsx';
import { fmt, fmtPct, uid, growthStats, todayISO } from '../storage.js';

const tooltipStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 0,
  color: 'var(--text)',
  boxShadow: 'var(--shadow)',
  fontFamily: "'Google Sans', system-ui, sans-serif",
  padding: '8px 12px',
  fontSize: 12,
};

function formatAxisDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });
}

function GrowthTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div style={tooltipStyle}>
      <div style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{formatAxisDate(point.date)}</div>
      <div>
        <span style={{ color: 'var(--text-muted)' }}>Current value</span>
        <span style={{ marginLeft: 8, fontWeight: 600 }}>{fmt(point.valuation)}</span>
      </div>
    </div>
  );
}

export default function GrowthChart({ history, startDate, currentValue, invested, onChange }) {
  const [draft, setDraft] = useState({ date: '', value: '' });

  const series = useMemo(() => {
    const sorted = (history || [])
      .filter((point) => !startDate || point.date >= startDate)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (currentValue == null || !Number.isFinite(Number(currentValue))) return sorted;

    const today = todayISO();
    const prior = sorted.filter((p) => p.date !== today);
    const prevInvested =
      sorted.find((p) => p.date === today)?.invested ??
      sorted[sorted.length - 1]?.invested ??
      Number(invested || 0);

    return [
      ...prior,
      {
        date: today,
        valuation: Number(currentValue),
        invested: Math.max(Number(invested || 0), Number(prevInvested || 0)),
      },
    ].sort((a, b) => a.date.localeCompare(b.date));
  }, [history, startDate, currentValue, invested]);

  const stats = useMemo(() => growthStats(series), [series]);

  const stroke = 'var(--primary)';
  const fillId = 'growthFill';

  const addPoint = () => {
    if (!draft.date || draft.value === '' || (startDate && draft.date < startDate)) return;
    const base = [...(history || [])].sort((a, b) => a.date.localeCompare(b.date));
    const nearestInvested =
      [...base].reverse().find((p) => p.date <= draft.date)?.invested ?? Number(invested || 0);
    const next = [
      ...base.filter((p) => p.date !== draft.date),
      {
        id: uid(),
        date: draft.date,
        valuation: Number(draft.value),
        invested: Number(nearestInvested || 0),
      },
    ].sort((a, b) => a.date.localeCompare(b.date));
    onChange(next);
    setDraft({ date: '', value: '' });
  };

  const removePoint = (date) => {
    onChange((history || []).filter((p) => p.date !== date));
  };

  const axisTick = {
    fill: 'var(--text-muted)',
    fontSize: 11,
    fontFamily: 'Google Sans, system-ui, sans-serif',
  };

  return (
    <section className="card growth-card">
      <div className="card-header">
        <div>
          <h2>Portfolio growth</h2>
          <p className="card-note">
            From {formatAxisDate(startDate || series[0]?.date || '')} to today — current value over
            time. Today updates automatically when you change numbers.
          </p>
        </div>
      </div>

      <div className="insight-stats growth-stats">
        <div className="insight-stat">
          <span className="stat-label">Starting value</span>
          <span className="stat-value">{fmt(stats.start)}</span>
        </div>
        <div className="insight-stat insight-stat-primary">
          <span className="stat-label">Current value</span>
          <span className="stat-value">{fmt(stats.end)}</span>
        </div>
        <div className="insight-stat">
          <span className="stat-label">Change</span>
          <span className={`stat-value ${stats.up ? 'positive' : 'negative'}`}>
            {stats.change >= 0 ? '+' : ''}
            {fmt(stats.change)}
          </span>
          <span className={`stat-sub ${stats.up ? 'positive' : 'negative'}`}>
            {fmtPct(stats.changePct)}
          </span>
        </div>
        <div className="insight-stat">
          <span className="stat-label">Range</span>
          <span className="stat-value range-value">
            <span>{fmt(stats.low)}</span>
            <span className="range-separator" aria-hidden="true">–</span>
            <span>{fmt(stats.high)}</span>
          </span>
        </div>
      </div>

      {series.length < 2 ? (
        <p className="empty-note">
          Need at least two history points to draw the chart. Add a past value below.
        </p>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={series} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity={0.28} />
                <stop offset="100%" stopColor={stroke} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis
              dataKey="date"
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              tickFormatter={formatAxisDate}
              minTickGap={28}
            />
            <YAxis
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              width={72}
              tickFormatter={fmt}
              domain={['auto', 'auto']}
            />
            <Tooltip content={<GrowthTooltip />} />
            <ReferenceLine
              y={stats.start}
              stroke="var(--border-strong)"
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
            />
            <Area
              type="linear"
              strokeLinejoin="miter"
              strokeLinecap="butt"
              dataKey="valuation"
              stroke={stroke}
              strokeWidth={2.5}
              fill={`url(#${fillId})`}
              name="Current value"
              dot={false}
              activeDot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}

      <div className="history-editor">
        <h3 className="subheading">Log a past value</h3>
        <div className="history-form history-form-simple">
          <input
            className="cell-input"
            type="date"
            min={startDate}
            value={draft.date}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
          />
          <input
            className="cell-input num"
            type="number"
            placeholder="Current value"
            value={draft.value}
            onChange={(e) => setDraft({ ...draft, value: e.target.value })}
          />
          <button className="btn btn-add" onClick={addPoint} disabled={!draft.date || draft.value === ''}>
            Add point
          </button>
        </div>

        {series.length > 0 && (
          <div className="table-scroll">
            <table className="data-table history-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="num">Current value</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {[...series].reverse().map((p) => (
                  <tr key={p.date}>
                    <td>{formatAxisDate(p.date)}</td>
                    <td className="num">{fmt(p.valuation)}</td>
                    <td className="row-actions">
                      <button
                        className="btn-icon"
                        title="Remove point"
                        onClick={() => removePoint(p.date)}
                      >
                        <AppIcon name="remove" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
