import { fmt } from '../storage.js';
import { DEFAULT_ZAKAT_SETTINGS, HIJRI_MONTHS, zakatDates, zakatDue } from '../zakat.js';

const DAY_MS = 86400000;
const dateLabel = (date) =>
  date ? date.toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function Zakat({ assets, liabilitiesTotal, settings, onSettingsChange }) {
  const { month, day, deductLiabilities } = { ...DEFAULT_ZAKAT_SETTINGS, ...settings };
  const set = (patch) => onSettingsChange({ month, day, deductLiabilities, ...patch });

  const { wealth, due } = zakatDue(assets, liabilitiesTotal, deductLiabilities);
  const { last, next } = zakatDates({ month, day });
  const daysLeft = next ? Math.max(0, Math.round((next - new Date(new Date().setHours(12, 0, 0, 0))) / DAY_MS)) : null;
  const progress = last && next ? Math.min(100, ((next - last - daysLeft * DAY_MS) / (next - last)) * 100) : 0;

  return (
    <section className="card zakat-card">
      <div className="card-header">
        <div>
          <h2>Zakat</h2>
          <p className="card-note">2.5% of your wealth, due once every Hijri year — amounts in PKR.</p>
        </div>
      </div>

      <div className="zakat-inputs">
        <label>Zakat day
          <select className="cell-input" value={day} onChange={(e) => set({ day: Number(e.target.value) })}>
            {Array.from({ length: 29 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <label>Hijri month
          <select className="cell-input" value={month} onChange={(e) => set({ month: Number(e.target.value) })}>
            {HIJRI_MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
          </select>
        </label>
        <label className="zakat-toggle">
          <input type="checkbox" checked={deductLiabilities} onChange={(e) => set({ deductLiabilities: e.target.checked })} />
          Deduct liabilities
        </label>
      </div>

      <div className="zakat-summary" aria-live="polite">
        <span>Total assets <strong>PKR {fmt(assets)}</strong></span>
        {deductLiabilities && <span>Liabilities <strong className="negative">− PKR {fmt(liabilitiesTotal)}</strong></span>}
        <span>Zakatable wealth <strong>PKR {fmt(wealth)}</strong></span>
        <span className="zakat-due">Zakat due (2.5%) <strong>PKR {fmt(due)}</strong></span>
      </div>

      <div className="zakat-year">
        <div><small>Last zakat day</small><strong>{dateLabel(last)}</strong></div>
        <div className="zakat-countdown">
          <strong>{daysLeft === 0 ? 'Due today' : `${daysLeft ?? '—'} days left`}</strong>
          <small>{day} {HIJRI_MONTHS[month - 1]}</small>
        </div>
        <div><small>Next zakat day</small><strong>{dateLabel(next)}</strong></div>
      </div>
      <div className="zakat-progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Zakat year elapsed">
        <span style={{ width: `${progress}%` }} />
      </div>
      <p className="card-note payoff-note">Hijri dates use the Umm al-Qura calendar and may differ by a day from local moon sighting. Nisab is not checked.</p>
    </section>
  );
}
