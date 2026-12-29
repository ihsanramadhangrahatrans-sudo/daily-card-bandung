import React, { useState, useRef, useEffect, useMemo } from 'react';

export function isKosongan(value) {
  return String(value || '').toUpperCase().includes('KOSONGAN');
}

export function parseDurationToMinutes(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '-') return null;

  // Contoh: "05 Day, 02:46", "5 days 02:46:00", "1 hari 3 jam"
  const dayMatch = s.match(/(\d+)\s*(?:day|days|hari)/i);
  const days = dayMatch ? parseInt(dayMatch[1], 10) : 0;

  // Ambil HH:MM atau HH:MM:SS
  const timeMatch = s.match(/(\d{1,3}):(\d{2})(?::(\d{2}))?/);
  if (timeMatch) {
    const hours = parseInt(timeMatch[1], 10);
    const mins = parseInt(timeMatch[2], 10);
    const secs = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0;
    return days * 1440 + hours * 60 + mins + secs / 60;
  }

  // Fallback angka murni
  const num = Number(s.replace(',', '.'));
  return Number.isFinite(num) ? days * 1440 + num : null;
}

export function compareValuesByType(a, b, sortType = 'text', dir = 'asc') {
  const factor = dir === 'desc' ? -1 : 1;

  if (sortType === 'duration') {
    const ma = parseDurationToMinutes(a);
    const mb = parseDurationToMinutes(b);
    if (ma === null && mb === null) return 0;
    if (ma === null) return 1; // kosong/dash selalu di bawah
    if (mb === null) return -1;
    return (ma - mb) * factor;
  }

  const sa = String(a ?? '').trim();
  const sb = String(b ?? '').trim();
  const emptyA = !sa || sa === '-';
  const emptyB = !sb || sb === '-';
  if (emptyA && emptyB) return 0;
  if (emptyA) return 1;
  if (emptyB) return -1;

  return sa.localeCompare(sb, 'id', { numeric: true, sensitivity: 'base' }) * factor;
}

export function ColumnHeaderFilter({
  label,
  options = [],
  selected = [],
  onChange,
  sortType = 'text',
  sortDir = null, // 'asc' | 'desc' | null
  onSortChange,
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
    const base = !q
      ? options
      : options.filter((opt) => String(opt).toLowerCase().includes(q));
    return [...base].sort((a, b) => compareValuesByType(a, b, sortType, sortDir || 'asc'));
  }, [options, query, sortType, sortDir]);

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
  const ascLabel = sortType === 'duration' ? 'Tercepat / Terkecil' : 'A → Z / Kecil → Besar';
  const descLabel = sortType === 'duration' ? 'Terlama / Terbesar' : 'Z → A / Besar → Kecil';

  const btnClass = dark
    ? activeCount > 0 || sortDir
      ? 'bg-blue-500 text-white hover:bg-blue-400'
      : 'text-white hover:bg-slate-700'
    : activeCount > 0 || sortDir
    ? 'bg-blue-100 text-blue-800 hover:bg-blue-200'
    : 'text-gray-700 hover:bg-gray-200/70';

  return (
    <div ref={wrapperRef} className="relative inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-left font-semibold transition ${btnClass}`}
        title={`Filter & urutkan ${label}`}
      >
        <span>{label}</span>
        {sortDir && (
          <span className="text-[10px] font-bold">{sortDir === 'asc' ? '↑' : '↓'}</span>
        )}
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
          className={`absolute top-full z-40 mt-1 w-64 rounded-lg border border-gray-200 bg-white p-2 text-slate-900 shadow-lg ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {onSortChange && (
            <div className="mb-2 grid grid-cols-2 gap-1 border-b pb-2 text-[11px] font-normal">
              <button
                type="button"
                onClick={() => onSortChange(sortDir === 'asc' ? null : 'asc')}
                className={`rounded border px-1.5 py-1 text-left ${
                  sortDir === 'asc'
                    ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                ↑ {ascLabel}
              </button>
              <button
                type="button"
                onClick={() => onSortChange(sortDir === 'desc' ? null : 'desc')}
                className={`rounded border px-1.5 py-1 text-left ${
                  sortDir === 'desc'
                    ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                ↓ {descLabel}
              </button>
            </div>
          )}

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
  sortConfig = { key: null, dir: null },
  onSortChange,
  onChangeColumn,
  onResetAll,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40 md:hidden">
      <div className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold text-gray-900">Filter & Urutan Kolom</h3>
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
            const isSorted = sortConfig?.key === col.key && sortConfig?.dir;
            return (
              <details key={col.key} className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-gray-800">
                  <span>
                    {col.label} {isSorted ? `(${sortConfig.dir === 'asc' ? '↑' : '↓'})` : ''}
                  </span>
                  {selected.length > 0 && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] text-white">
                      {selected.length} dipilih
                    </span>
                  )}
                </summary>

                {onSortChange && (
                  <div className="mt-2 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onSortChange(
                          col.key,
                          sortConfig?.key === col.key && sortConfig?.dir === 'asc' ? null : 'asc'
                        )
                      }
                      className={`flex-1 rounded border px-2 py-1 text-[11px] ${
                        sortConfig?.key === col.key && sortConfig?.dir === 'asc'
                          ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700'
                          : 'border-gray-200 bg-white text-gray-700'
                      }`}
                    >
                      ↑ {col.sortType === 'duration' ? 'Tercepat' : 'Naik'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSortChange(
                          col.key,
                          sortConfig?.key === col.key && sortConfig?.dir === 'desc' ? null : 'desc'
                        )
                      }
                      className={`flex-1 rounded border px-2 py-1 text-[11px] ${
                        sortConfig?.key === col.key && sortConfig?.dir === 'desc'
                          ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700'
                          : 'border-gray-200 bg-white text-gray-700'
                      }`}
                    >
                      ↓ {col.sortType === 'duration' ? 'Terlama' : 'Turun'}
                    </button>
                  </div>
                )}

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