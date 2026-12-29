import React, { useState, useRef, useEffect, useMemo } from 'react';

export function isKosongan(value) {
  return String(value || '').toUpperCase().includes('KOSONGAN');
}

export function ColumnHeaderFilter({
  label,
  options = [],
  selected = [],
  onChange,
  align = 'left',
  dark = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => String(opt).toLowerCase().includes(q));
  }, [options, query]);

  const toggleValue = (val) => {
    if (selected.includes(val)) {
      onChange(selected.filter((v) => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const selectAllVisible = () => {
    const merged = Array.from(new Set([...selected, ...filteredOptions]));
    onChange(merged);
  };

  const clearAll = () => {
    onChange([]);
    setQuery('');
  };

  const activeCount = selected.length;

  const btnClass = dark
    ? activeCount > 0
      ? 'bg-blue-500 text-white hover:bg-blue-400'
      : 'text-white hover:bg-slate-700'
    : activeCount > 0
    ? 'bg-blue-100 text-blue-800 hover:bg-blue-200'
    : 'text-gray-700 hover:bg-gray-200/70';

  return (
    <div ref={wrapperRef} className="relative inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-left font-semibold transition ${btnClass}`}
        title={`Filter ${label}`}
      >
        <span>{label}</span>
        {activeCount > 0 && (
          <span
            className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${
              dark ? 'bg-white text-blue-700' : 'bg-blue-600 text-white'
            }`}
          >
            {activeCount}
          </span>
        )}
        <span className="text-[10px] opacity-75">▾</span>
      </button>

      {open && (
        <div
          className={`absolute top-full z-40 mt-1 w-60 rounded-lg border border-gray-200 bg-white p-2 shadow-lg text-slate-900 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Cari ${label}...`}
            className="mb-2 w-full rounded border border-gray-300 px-2 py-1 text-xs font-normal text-gray-800 focus:border-blue-500 focus:outline-none"
          />

          <div className="mb-1.5 flex items-center justify-between text-[11px] font-normal">
            <button
              type="button"
              onClick={selectAllVisible}
              className="text-blue-600 hover:underline"
            >
              Pilih semua
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="text-red-600 hover:underline"
            >
              Reset
            </button>
          </div>

          <div className="max-h-52 space-y-0.5 overflow-y-auto pr-1 text-xs font-normal text-gray-700">
            {filteredOptions.length === 0 ? (
              <div className="py-3 text-center text-gray-400">Tidak ada opsi</div>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selected.includes(opt);
                const displayText = opt === '' ? '(Kosong)' : opt;
                return (
                  <label
                    key={opt || '__EMPTY__'}
                    className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-gray-100"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleValue(opt)}
                      className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
                    />
                    <span className="truncate">{displayText}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function MobileColumnFilterDrawer({
  isOpen,
  onClose,
  columns = [],
  filters = {},
  optionsByColumn = {},
  onChangeColumn,
  onResetAll,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40 md:hidden">
      <div className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold text-gray-900">Filter Kolom (Bertingkat)</h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onResetAll}
              className="text-xs font-medium text-red-600 hover:underline"
            >
              Reset Semua
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded bg-slate-900 px-3 py-1 text-xs font-medium text-white"
            >
              Tutup
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {columns.map((col) => {
            const opts = optionsByColumn[col.key] || [];
            const selected = filters[col.key] || [];
            return (
              <details key={col.key} className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-gray-800">
                  <span>{col.label}</span>
                  {selected.length > 0 && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] text-white">
                      {selected.length} dipilih
                    </span>
                  )}
                </summary>
                <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded bg-white p-2">
                  {opts.length === 0 ? (
                    <div className="py-1 text-xs text-gray-400">Tidak ada opsi</div>
                  ) : (
                    opts.map((opt) => {
                      const checked = selected.includes(opt);
                      return (
                        <label
                          key={opt || '__EMPTY__'}
                          className="flex items-center gap-2 rounded px-1 py-1 text-xs text-gray-700 hover:bg-gray-100"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              if (checked) {
                                onChangeColumn(
                                  col.key,
                                  selected.filter((v) => v !== opt)
                                );
                              } else {
                                onChangeColumn(col.key, [...selected, opt]);
                              }
                            }}
                            className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
                          />
                          <span className="truncate">{opt === '' ? '(Kosong)' : opt}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </div>
  );
}