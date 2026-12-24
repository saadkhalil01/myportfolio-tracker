import { useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt, fmtPrice, numberInputValue } from '../storage.js';
import { stockColor } from '../stockColors.js';
import { peVerdict } from '../stockValuation.js';
import AppIcon from './AppIcon.jsx';
import StockCategorySelect from './StockCategorySelect.jsx';
import StockLogo from './StockLogo.jsx';
import './HoldingRow.css';

const signed = (n, format) => `${n >= 0 ? '+' : ''}${format(n)}`;

const showDialog = (el) => {
  if (el && !el.open) el.showModal();
};

export default function HoldingRow({ holding, metrics, valuation, quoteStatus, defaultOpen, onUpdate, onRemove }) {
  const [open, setOpen] = useState(defaultOpen);
  const close = () => setOpen(false);
  const { q, price, shares, cost, value, pl } = metrics;
  const color = stockColor(holding);
  const label = holding.name || 'stock';
  const verdict = peVerdict(valuation);
  const dayClass = q?.change > 0 ? 'positive' : q?.change < 0 ? 'negative' : '';

  return (
    <>
      <button type="button" className="holding-row" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <StockLogo name={holding.name} category={holding.category} color={color} />
        <span className="holding-name">
          {holding.name || 'New stock'}
          <small>{fmtPrice(shares)} {shares === 1 ? 'share' : 'shares'}</small>
        </span>
        <span className="holding-num">{fmt(cost)}</span>
        <span className={`holding-num ${price == null ? '' : pl >= 0 ? 'positive' : 'negative'}`}>
          {price == null ? '—' : signed(pl, fmt)}
        </span>
        <AppIcon name="more" size={16} className="holding-more" />
      </button>

      {/* Portalled because editing can re-sort the rows, and moving an open dialog in the DOM closes it. */}
      {open && createPortal(
        <dialog
          ref={showDialog}
          className="modal holding-modal"
          aria-label={`${label} details`}
          onClose={close}
          onPointerDown={(e) => e.target === e.currentTarget && close()}
        >
          <div className="holding-modal-body">
            <header className="holding-modal-head">
              <StockLogo name={holding.name} category={holding.category} color={color} size={32} />
              <h2>{holding.name || 'New stock'}</h2>
              <button type="button" className="btn-icon modal-close-btn" aria-label="Close" onClick={close}>
                <AppIcon name="remove" size={18} />
              </button>
            </header>
            <div className="holding-details">
              <label className="holding-field">
                <span>Symbol</span>
                <input className="cell-input" value={holding.name} placeholder="e.g. EFERT"
                  onChange={(e) => onUpdate('name', e.target.value)} />
              </label>
              <label className="holding-field">
                <span>Avg buy</span>
                <input className="cell-input" type="number" step="any" value={holding.avgBuy}
                  onChange={(e) => onUpdate('avgBuy', numberInputValue(e.target.value))} />
              </label>
              <label className="holding-field">
                <span>Shares</span>
                <input className="cell-input" type="number" step="any" value={holding.shares}
                  onChange={(e) => onUpdate('shares', numberInputValue(e.target.value))} />
              </label>
              <div className="holding-field">
                <span>Price</span>
                <strong>{price != null ? fmtPrice(price) : quoteStatus === 'loading' ? '…' : '—'}</strong>
                {price != null && q.change != null && (
                  <small className={dayClass}>
                    {signed(q.change, fmtPrice)}
                    {q.changePct != null && ` (${signed(q.changePct, fmtPrice)}%)`}
                  </small>
                )}
              </div>
              <div className="holding-field">
                <span>Market value</span>
                <strong>{price != null ? fmt(value) : '—'}</strong>
              </div>
              <div className="holding-field" title={verdict?.note}>
                <span>P/E</span>
                <strong>{valuation?.pe > 0 ? fmtPrice(valuation.pe, 1) : '—'}</strong>
                {verdict && <small className={`pe-badge pe-badge--${verdict.tone}`}>{verdict.label}</small>}
              </div>
              <div className="holding-field">
                <span>Sector</span>
                <StockCategorySelect value={holding.category} stockName={holding.name} color={color}
                  onChange={(category) => onUpdate('category', category)} />
              </div>
              <div className="holding-field">
                <span>Color</span>
                <label className="category-color-picker-wrap" title={`Choose color for ${label}`}>
                  <input className="category-color-picker" type="color" value={color}
                    aria-label={`Choose color for ${label}`}
                    onChange={(e) => onUpdate('customColor', e.target.value)} />
                </label>
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn holding-remove" onClick={onRemove}>Remove stock</button>
              <button type="button" className="btn btn-primary" onClick={close}>Done</button>
            </div>
          </div>
        </dialog>,
        document.body
      )}
    </>
  );
}
