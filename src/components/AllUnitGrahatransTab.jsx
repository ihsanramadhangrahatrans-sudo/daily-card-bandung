import React, { useEffect, useMemo, useState } from 'react';

const PAGE_SIZE = 30;

export default function AllUnitGrahatransTab({ apiUrl, isActive }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const [serverTime, setServerTime] = useState('');

  const [search, setSearch] = useState('');
  const [noPoliceFilter, setNoPoliceFilter] = useState('');
  const [supervisorFilter, setSupervisorFilter] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [page, setPage] = useState(1);

  const fetchData = async (forceRefresh = false) => {
    if (!apiUrl) {
      setError('API_URL kosong.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const sep = apiUrl.includes('?') ? '&' : '?';
      const url = `${apiUrl}${sep}action=getAllUnitsGrahatrans${forceRefresh ? '&refresh=1' : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.ok === false) throw new Error(data.error || 'Gagal ambil data');
      setRows(Array.isArray(data.rows) ? data.rows : []);
      setServerTime(data.server?.value || '');
      setHasLoaded(true);
      setPage(1);
    } catch (err) {
      setError(`Gagal memuat All Unit Grahatrans: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isActive && !hasLoaded && !loading) {
      fetchData(false);
    }
  }, [isActive, hasLoaded, loading]);

  const noPoliceOptions = useMemo(() => {
    const set = new Set(rows.map((r) => r.noPolice).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const supervisorOptions = useMemo(() => {
    const set = new Set(rows.map((r) => r.supervisor).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const siteOptions = useMemo(() => {
    const set = new Set(rows.map((r) => r.site).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (noPoliceFilter && r.noPolice !== noPoliceFilter) return false;
      if (supervisorFilter && r.supervisor !== supervisorFilter) return false;
      if (siteFilter && r.site !== siteFilter) return false;
      if (!q) return true;
      return (
        r.noPolice.toLowerCase().includes(q) ||
        r.tipeUnit.toLowerCase().includes(q) ||
        r.driver.toLowerCase().includes(q) ||
        r.supervisor.toLowerCase().includes(q) ||
        r.site.toLowerCase().includes(q) ||
        r.activity.toLowerCase().includes(q) ||
        r.duration.toLowerCase().includes(q) ||
        r.posisi.toLowerCase().includes(q) ||
        r.doTerakhir.toLowerCase().includes(q)
      );
    });
  }, [rows, search, noPoliceFilter, supervisorFilter, siteFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const resetFilters = () => {
    setSearch('');
    setNoPoliceFilter('');
    setSupervisorFilter('');
    setSiteFilter('');
    setPage(1);
  };

  return (
    <div className="space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5 rounded-lg border bg-white p-3">
        <div>
          <h2 className="text-base font-semibold sm:text-lg">All Unit Grahatrans</h2>
          <p className="text-xs text-gray-600 sm:text-sm">
            Jumlah data terfilter: <strong>{filteredRows.length}</strong> dari {rows.length} unit
            {serverTime ? ` • ${serverTime}` : ''}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            onClick={resetFilters}
            className="flex-1 rounded border px-3 py-2 text-sm sm:flex-initial sm:py-1.5"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={loading}
            className="flex-1 rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50 sm:flex-initial sm:py-1.5"
          >
            {loading ? 'Memuat...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 rounded-lg border bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search semua data..."
          className="rounded border px-3 py-2 text-sm"
        />

        <select
          value={noPoliceFilter}
          onChange={(e) => {
            setNoPoliceFilter(e.target.value);
            setPage(1);
          }}
          className="rounded border bg-white px-3 py-2 text-sm"
        >
          <option value="">Semua No Police</option>
          {noPoliceOptions.map((nopol) => (
            <option key={nopol} value={nopol}>
              {nopol}
            </option>
          ))}
        </select>

        <select
          value={supervisorFilter}
          onChange={(e) => {
            setSupervisorFilter(e.target.value);
            setPage(1);
          }}
          className="rounded border bg-white px-3 py-2 text-sm"
        >
          <option value="">Semua Supervisor</option>
          {supervisorOptions.map((spv) => (
            <option key={spv} value={spv}>
              {spv}
            </option>
          ))}
        </select>

        <select
          value={siteFilter}
          onChange={(e) => {
            setSiteFilter(e.target.value);
            setPage(1);
          }}
          className="rounded border bg-white px-3 py-2 text-sm"
        >
          <option value="">Semua Site</option>
          {siteOptions.map((site) => (
            <option key={site} value={site}>
              {site}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Mobile View (Card) */}
      <div className="space-y-2.5 md:hidden">
        {loading && !hasLoaded ? (
          <div className="rounded-lg border bg-white p-6 text-center text-sm text-gray-500">
            Mengambil semua unit Grahatrans...
          </div>
        ) : pagedRows.length === 0 ? (
          <div className="rounded-lg border bg-white p-6 text-center text-sm text-gray-500">
            Tidak ada data yang cocok dengan filter.
          </div>
        ) : (
          pagedRows.map((r, idx) => (
            <div key={`${r.noPolice}-${idx}`} className="space-y-1.5 rounded-lg border bg-white p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{r.noPolice || '-'}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {r.site || '-'}
                </span>
              </div>
              <div className="text-xs text-gray-500">
                {r.tipeUnit || '-'} • Driver: <span className="text-gray-800">{r.driver || '-'}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1 text-xs">
                <div><span className="text-gray-500">SPV:</span> {r.supervisor || '-'}</div>
                <div><span className="text-gray-500">Durasi:</span> {r.duration || '-'}</div>
                <div className="col-span-2"><span className="text-gray-500">Activity:</span> {r.activity || '-'}</div>
                <div className="col-span-2"><span className="text-gray-500">Posisi:</span> {r.posisi || '-'}</div>
                <div className="col-span-2"><span className="text-gray-500">DO Terakhir:</span> {r.doTerakhir || '-'}</div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop View (Table) */}
      <div className="hidden overflow-x-auto rounded-lg border bg-white md:block">
        <table className="min-w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-gray-100 text-left">
            <tr>
              <th className="border-b px-3 py-2">No Police</th>
              <th className="border-b px-3 py-2">Tipe Unit</th>
              <th className="border-b px-3 py-2">Driver</th>
              <th className="border-b px-3 py-2">Supervisor</th>
              <th className="border-b px-3 py-2">Site</th>
              <th className="border-b px-3 py-2">Activity</th>
              <th className="border-b px-3 py-2">Duration</th>
              <th className="border-b px-3 py-2">Posisi</th>
              <th className="border-b px-3 py-2">DO Terakhir</th>
            </tr>
          </thead>
          <tbody>
            {loading && !hasLoaded ? (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-gray-500">
                  Mengambil semua unit Grahatrans dari Database Unit...
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-gray-500">
                  Tidak ada data yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              pagedRows.map((r, idx) => (
                <tr key={`${r.noPolice}-${idx}`} className="odd:bg-white even:bg-gray-50">
                  <td className="border-b px-3 py-2 whitespace-nowrap">{r.noPolice}</td>
                  <td className="border-b px-3 py-2 whitespace-nowrap">{r.tipeUnit}</td>
                  <td className="border-b px-3 py-2">{r.driver}</td>
                  <td className="border-b px-3 py-2">{r.supervisor}</td>
                  <td className="border-b px-3 py-2 whitespace-nowrap">{r.site}</td>
                  <td className="border-b px-3 py-2">{r.activity}</td>
                  <td className="border-b px-3 py-2 whitespace-nowrap">{r.duration}</td>
                  <td className="border-b px-3 py-2">{r.posisi}</td>
                  <td className="border-b px-3 py-2">{r.doTerakhir}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between rounded-lg border bg-white px-3 py-2 text-sm">
        <span>
          Halaman {safePage} dari {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border px-3 py-1.5 disabled:opacity-50"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded border px-3 py-1.5 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}