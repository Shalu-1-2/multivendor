import React from 'react';
import Icon from './Icon';

// - / + buttons ke saath quantity (poora number, 1 se 100000)
function QtyStepper({ value, onChange, disabled = false }) {
  const set = (next) => onChange(Math.min(100000, Math.max(1, next)));

  return (
    <div className="qty">
      <button type="button" onClick={() => set(value - 1)} disabled={disabled || value <= 1} aria-label="Decrease">
        <Icon name="minus" size={18} />
      </button>

      <input
        type="text"
        inputMode="numeric"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^0-9]/g, '');
          onChange(digits === '' ? 1 : Math.min(100000, Math.max(1, Number(digits))));
        }}
        aria-label="Quantity"
      />

      <button type="button" onClick={() => set(value + 1)} disabled={disabled} aria-label="Increase">
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

export default QtyStepper;
