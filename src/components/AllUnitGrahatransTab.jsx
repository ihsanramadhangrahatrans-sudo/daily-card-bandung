import React, { useEffect, useMemo, useState } from 'react';
import {
  ColumnHeaderFilter,
  MobileColumnFilterDrawer,
  compareValuesByType,
  isKosongan,
} from './ColumnHeaderFilter';

const COLUMNS = [
  { key: 'noPolice', label: 'No Police' },
  { key: 'tipeUnit', label: 'Tipe Unit' },
  { key: 'driver', label: 'Driver' },
  { key: 'supervisor', label: 'Supervisor' },
  { key: 'site', label: 'Site' },
  { key: 'activity', label: 'Activity' },
  { key: 'duration', label: 'Duration', sortType: 'duration' },
  { key: 'posisi', label: 'Posisi' },
  { key: 'doTerakhir', label: 'DO Terakhir' },
];

const PAGE_SIZE = 50;

export default function AllUnitGrahatransTab({ apiUrl, isActive }) {
  const [rows, setRows] = useState([]);
  const [serverTime, setServerTime] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [loadedOnce, setLoadedOnce] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedSite, setSelectedSite] = useState('');
  const [selectedSupervisor, setSelectedSupervisor] = useState('');
  const [tipeMuatanFilter, setTipeMuatanFilter] = useState('ALL');
  const [colFilters, setColFilters] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: null, dir: null });
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [page, setPage] = useState(1);

  const fetchAllUnits = async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const url = `${apiUrl}?action=getAllUnitsGrahatrans${forceRefresh ? '&refresh=1' : ''}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Gagal memuat data All Unit');
      setRows(Array.isArray(data.rows) ? data.rows : []);
      setServerTime(data.server?.value || '');
      setLoadedOnce(true);
      setPage(1);
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan saat mengambil data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isActive && !loadedOnce) {
      fetchAllUnits(false);
    }
  }, [isActive, loadedOnce]);

  const siteOptions = useMemo(() => {
    const base = selectedSupervisor
      ? rows.filter((r) => String(r.supervisor || '') === selectedSupervisor)
      : rows;
    return Array.from(new Set(base.map((r) => String(r.site || '').trim()).filter(Boolean))).sort();
  }, [rows, selectedSupervisor]);

  const supervisorOptions = useMemo(() => {
    const base = selectedSite
      ? rows.filter((r) => String(r.site || '') === selectedSite)
      : rows;
    return Array.from(
      new Set(base.map((r) => String(r.supervisor || '').trim()).filter(Boolean))
    ).sort();
  }, [rows, selectedSite]);

  const baseRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedSite && String(r.site || '').trim() !== selectedSite) return false;
      if (selectedSupervisor && String(r.supervisor || '').trim() !== selectedSupervisor) return false;
      if (tipeMuatanFilter === 'KOSONG' && !isKosongan(r.doTerakhir)) return false;
      if (tipeMuatanFilter === 'ISI' && isKosongan(r.doTerakhir)) return false;
      if (q) {
        const haystack = COLUMNS.map((c) => String(r[c.key] || '')).join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, selectedSite, selectedSupervisor, tipeMuatanFilter]);

  const optionsByColumn = useMemo(() => {
    const out = {};
    COLUMNS.forEach((col) => {
      const subset = baseRows.filter((r) =>
        COLUMNS.every((other) => {
          if (other.key === col.key) return true;
          const active = colFilters[other.key];
          if (!active || active.length === 0) return true;
          return active.includes(String(r[other.key] || '').trim());
        })
      );
      out[col.key] = Array.from(
        new Set(subset.map((r) => String(r[col.key] || '').trim()))
      ).sort();
    });
    return out;
  }, [baseRows, colFilters]);

  const filteredRows = useMemo(() => {
    const list = baseRows.filter((r) =>
      COLUMNS.every((col) => {
        const active = colFilters[col.key];
        if (!active || active.length === 0) return true;
        return active.includes(String(r[col.key] || '').trim());
      })
    );

    if (!sortConfig.key || !sortConfig.dir) return list;
    const col = COLUMNS.find((c) => c.key === sortConfig.key);
    return [...list].sort((a, b) =>
      compareValuesByType(
        a[sortConfig.key],
        b[sortConfig.key],
        col?.sortType || 'text',
        sortConfig.dir
      )
    );
  }, [baseRows, colFilters, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const totalActiveColFilters = useMemo(
    () => Object.values(colFilters).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0),
    [colFilters]
  );

  const setColumnFilter = (key, values) => {
    setColFilters((prev) => ({ ...prev, [key]: values }));
    setPage(1);
  };

  const handleSortChange = (key, dir) => {
    setSortConfig({ key: dir ? key : null, dir });
    setPage(1);
  };

  const resetAllFilters = () => {
    setSearch('');
    setSelectedSite('');
    setSelectedSupervisor('');
    setTipeMuatanFilter('ALL');
    setColFilters({});
    setSortConfig({ key: null, dir: null });
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-[1600px] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-white p-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">All Unit Grahatrans</h2>
          <p className="text-xs text-gray-500">
            Server Time: {serverTime || '-'} · Menampilkan{' '}
            <span className="font-semibold text-slate-800">{filteredRows.length}</span> dari{' '}
            {rows.length} unit
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchAllUnits(true)}
          disabled={loading}
          className="rounded bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {loading ? 'Memuat...' : 'Refresh Data'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-white p-3">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Cari nopol, driver, posisi, DO..."
          className="w-full sm:w-64 rounded border border-gray-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
        />

        <select
          value={selectedSite}
          onChange={(e) => {
            setSelectedSite(e.target.value);
            setPage(1);
          }}
          className="rounded border border-gray-300 px-2.5 py-1.5 text-xs bg-white focus:border-blue-500 focus:outline-none"
        >
          <option value="">Semua Site ({siteOptions.length})</option>
          {siteOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={selectedSupervisor}
          onChange={(e) => {
            setSelectedSupervisor(e.target.value);
            setPage(1);
          }}
          className="rounded border border-gray-300 px-2.5 py-1.5 text-xs bg-white focus:border-blue-500 focus:outline-none"
        >
          <option value="">Semua Supervisor ({supervisorOptions.length})</option>
          {supervisorOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={tipeMuatanFilter}
          onChange={(e) => {
            setTipeMuatanFilter(e.target.value);
            setPage(1);
          }}
          className="rounded border border-gray-300 px-2.5 py-1.5 text-xs bg-white focus:border-blue-500 focus:outline-none"
        >
          <option value="ALL">Tipe Muatan (Semua)</option>
          <option value="ISI">ISI</option>
          <option value="KOSONG">KOSONG</option>
        </select>

        <button
          type="button"
          onClick={() => setMobileFilterOpen(true)}
          className="inline-flex items-center gap-1.5 rounded border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 md:hidden"
        >
          Filter & Urut
          {(totalActiveColFilters > 0 || sortConfig.dir) && (
            <span className="rounded-full bg-blue-600 px-1.5 text-[10px] text-white">
              {totalActiveColFilters + (sortConfig.dir ? 1 : 0)}
            </span>
          )}
        </button>

        {(search ||
          selectedSite ||
          selectedSupervisor ||
          tipeMuatanFilter !== 'ALL' ||
          totalActiveColFilters > 0 ||
          sortConfig.dir) && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="rounded px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            Reset Filter
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="hidden overflow-x-auto rounded-lg border bg-white md:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-gray-100 border-b">
            <tr>
              {COLUMNS.map((col, idx) => (
                <th key={col.key} className="whitespace-nowrap px-2.5 py-2">
                  <ColumnHeaderFilter
                    label={col.label}
                    options={optionsByColumn[col.key] || []}
                    selected={colFilters[col.key] || []}
                    onChange={(vals) => setColumnFilter(col.key, vals)}
                    sortType={col.sortType || 'text'}
                    sortDir={sortConfig.key === col.key ? sortConfig.dir : null}
                    onSortChange={(dir) => handleSortChange(col.key, dir)}
                    align={idx >= COLUMNS.length - 2 ? 'right' : 'left'}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="py-8 text-center text-gray-400">
                  {loading ? 'Memuat data...' : 'Tidak ada unit yang cocok dengan filter.'}
                </td>
              </tr>
            ) : (
              pageRows.map((row, idx) => {
                const kosong = isKosongan(row.doTerakhir);
                return (
                  <tr
                    key={`${row.noPolice}-${idx}`}
                    className={`hover:bg-gray-50 ${
                      kosong ? 'ring-2 ring-inset ring-red-300' : ''
                    }`}
                  >
                    <td className="whitespace-nowrap px-2.5 py-2 font-semibold text-slate-900">
                      {row.noPolice || '-'}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2">{row.tipeUnit || '-'}</td>
                    <td className="whitespace-nowrap px-2.5 py-2">{row.driver || '-'}</td>
                    <td className="whitespace-nowrap px-2.5 py-2">{row.supervisor || '-'}</td>
                    <td className="whitespace-nowrap px-2.5 py-2">{row.site || '-'}</td>
                    <td className="whitespace-nowrap px-2.5 py-2">{row.activity || '-'}</td>
                    <td className="whitespace-nowrap px-2.5 py-2">{row.duration || '-'}</td>
                    <td className="max-w-[240px] whitespace-normal break-words px-2.5 py-2">
                      {row.posisi || '-'}
                    </td>
                    <td className="max-w-[240px] whitespace-normal break-words px-2.5 py-2">
                      {row.doTerakhir || '-'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-2.5 md:hidden">
        {pageRows.length === 0 ? (
          <div className="rounded-lg border bg-white p-6 text-center text-xs text-gray-400">
            {loading ? 'Memuat data...' : 'Tidak ada unit yang cocok dengan filter.'}
          </div>
        ) : (
          pageRows.map((row, idx) => {
            const kosong = isKosongan(row.doTerakhir);
            return (
              <div
                key={`${row.noPolice}-${idx}`}
                className={`rounded-lg bg-white p-3 text-xs shadow-sm ${
                  kosong ? 'border-2 border-red-300' : 'border border-gray-200'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{row.noPolice || '-'}</span>
                  <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                    {row.site || '-'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-gray-700">
                  <div>
                    <span className="text-gray-400">Tipe:</span> {row.tipeUnit || '-'}
                  </div>
                  <div>
                    <span className="text-gray-400">Durasi:</span> {row.duration || '-'}
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-400">Driver:</span> {row.driver || '-'}
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-400">SPV:</span> {row.supervisor || '-'}
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-400">Activity:</span> {row.activity || '-'}
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-400">Posisi:</span> {row.posisi || '-'}
                  </div>
                  <div className="col-span-2">
                    <span className="text-gray-400">DO Terakhir:</span> {row.doTerakhir || '-'}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between rounded-lg border bg-white px-3 py-2 text-xs">
        <button
          type="button"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={safePage <= 1}
          className="rounded border px-2.5 py-1 disabled:opacity-40"
        >
          Prev
        </button>
        <span className="text-gray-600">
          Halaman <span className="font-semibold">{safePage}</span> / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={safePage >= totalPages}
          className="rounded border px-2.5 py-1 disabled:opacity-40"
        >
          Next
        </button>
      </div>

      <MobileColumnFilterDrawer
        isOpen={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        columns={COLUMNS}
        filters={colFilters}
        optionsByColumn={optionsByColumn}
        sortConfig={sortConfig}
        onSortChange={handleSortChange}
        onChangeColumn={setColumnFilter}
        onResetAll={() => {
          setColFilters({});
          setSortConfig({ key: null, dir: null });
          setPage(1);
        }}
      />
    </div>
  );
}