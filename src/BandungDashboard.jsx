import { useEffect, useMemo, useState } from 'react';
import {
  ColumnHeaderFilter,
  MobileColumnFilterDrawer,
  compareValuesByType,
  isKosongan,
} from './components/ColumnHeaderFilter';

const API_URL =
  import.meta.env.VITE_GAS_API_URL ||
  'https://script.google.com/macros/s/AKfycbzPfpKQ2a5N-h1jxi7HbIN1XZXL37jKHeYlcORd5le1JFgGIRp8YhpGqs5Ot6CiKKqHZg/exec';

function cleanDuration(raw) {
  const s = String(raw || '').trim();
  if (!s) return '-';
  const isoMatch = s.match(/^1899-\d{2}-\d{2}T(\d{2}:\d{2})/);
  return isoMatch ? isoMatch[1] : s;
}

function hasActiveDo(doSaatIni) {
  const s = String(doSaatIni || '').trim();
  return s !== '' && s !== '-';
}

const FILTER_COLUMNS = [
  { key: 'entitas', label: 'Entitas' },
  { key: 'tipeUnit', label: 'Tipe' },
  { key: 'noPolice', label: 'No Police' },
  { key: 'driver', label: 'Driver' },
  { key: 'supervisor', label: 'Supervisor' },
  { key: 'activity', label: 'Status TMS' },
  { key: 'durationClean', label: 'Duration', sortType: 'duration' },
  { key: 'location', label: 'Location' },
  { key: 'doSaatIni', label: 'DO Saat Ini' },
  { key: 'muatanTerakhir', label: 'DO Terakhir' },
  { key: 'statusValidasiEff', label: 'Status Validasi' },
  { key: 'catatan', label: 'Catatan' },
  { key: 'saveState', label: 'Save' },
];

export default function App() {
  const [data, setData] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState('');
  const [spvFilter, setSpvFilter] = useState('ALL');
  const [valFilter, setValFilter] = useState('ALL');
  const [tipeMuatanFilter, setTipeMuatanFilter] = useState('ALL');
  const [colFilters, setColFilters] = useState({});
  const [sortConfig, setSortConfig] = useState({ key: null, dir: null });
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [expandedCards, setExpandedCards] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState('');

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const savedMap = useMemo(() => {
    const map = new Map();
    if (!data) return map;
    (data.logClosing || []).forEach((u) => {
      const isBooked = hasActiveDo(u.doSaatIni);
      const v = (data.validations || {})[u.noPolice] || {};
      map.set(u.noPolice, {
        status: isBooked ? 'BOOKED' : (v.statusValidasi || ''),
        catatan: v.catatan || '',
      });
    });
    return map;
  }, [data]);

  const dirtyItems = useMemo(() => {
    if (!data) return [];
    const out = [];
    for (const u of data.logClosing) {
      const isBooked = hasActiveDo(u.doSaatIni);
      const prev = savedMap.get(u.noPolice) || { status: '', catatan: '' };
      const cur = drafts[u.noPolice] || { statusValidasi: '', catatan: '' };
      const curStatus = isBooked ? 'BOOKED' : (cur.statusValidasi || '');
      const curCatatan = cur.catatan || '';
      if (curStatus !== prev.status || curCatatan !== prev.catatan) {
        out.push({
          noPolice: u.noPolice,
          activityDb: u.activity,
          statusValidasi: curStatus,
          statusBadge: isBooked ? 'Auto Booked' : 'Valid Manual',
          catatan: curCatatan,
        });
      }
    }
    return out;
  }, [data, drafts, savedMap]);

  const dirtySet = useMemo(() => new Set(dirtyItems.map((x) => x.noPolice)), [dirtyItems]);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (dirtyItems.length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirtyItems.length]);

  const buildDrafts = (json) => {
    const init = {};
    (json.logClosing || []).forEach((u) => {
      const isBooked = hasActiveDo(u.doSaatIni);
      const v = (json.validations || {})[u.noPolice];
      init[u.noPolice] = {
        statusValidasi: isBooked ? 'BOOKED' : (v?.statusValidasi || ''),
        catatan: v?.catatan || '',
      };
    });
    return init;
  };

  const fetchData = async (action, warnIfDirty = false) => {
    if (warnIfDirty && dirtyItems.length > 0) {
      if (!window.confirm(`Ada ${dirtyItems.length} draft belum tersimpan. Lanjut?`)) return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}?action=${action}`);
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Gagal memuat data');
      setData(json);
      setDrafts(buildDrafts(json));
      notify(
        action === 'bootstrapOnly'
          ? `Loaded ${json.logClosing.length} unit`
          : `Synced ${json.logClosing.length} unit`
      );
    } catch (e) {
      notify(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData('bootstrapOnly', false);
  }, []);

  const handleDiscardDrafts = () => {
    if (!data || !dirtyItems.length) return;
    if (!window.confirm(`Buang ${dirtyItems.length} perubahan draft?`)) return;
    setDrafts(buildDrafts(data));
    notify('Draft dibuang');
  };

  const handleSaveBatch = async () => {
    if (!dirtyItems.length || !data) return;
    setSaving(true);
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'saveValidations',
          closingKey: data.closingKey,
          items: dirtyItems,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Gagal simpan');
      notify(
        `Tersimpan ${json.saved} unit · Rekap: ${json.rekapCount ?? '-'} baris (${json.updatedAt})`
      );
      await fetchData('bootstrapOnly', false);
    } catch (e) {
      notify(`Error: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveAndReset = async () => {
    if (!data) return;
    if (
      !window.confirm(
        'Arsipkan Validasi_Closing ke Arsip_Validasi, kosongkan Rekap_Validasi, lalu reset sesi baru?'
      )
    )
      return;
    const ketik = window.prompt('Ketik RESET untuk konfirmasi akhir:');
    if (ketik !== 'RESET') return;
    setResetting(true);
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'archiveAndReset', closingKey: data.closingKey }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Gagal reset');
      notify(`Diarsipkan ${json.archivedCount} baris & di-reset`);
      await fetchData('bootstrapOnly', false);
    } catch (e) {
      notify(`Error: ${e.message}`);
    } finally {
      setResetting(false);
    }
  };

  const supervisors = useMemo(() => {
    if (!data) return [];
    return [...new Set(data.logClosing.map((u) => u.supervisor).filter(Boolean))].sort();
  }, [data]);

  const getColumnValue = (u, key) => {
    const cur = drafts[u.noPolice] || { statusValidasi: '', catatan: '' };
    const isBooked = hasActiveDo(u.doSaatIni);
    const effStatus = isBooked ? 'BOOKED' : (cur.statusValidasi || '');
    const dirty = dirtySet.has(u.noPolice);

    if (key === 'durationClean') return cleanDuration(u.duration);
    if (key === 'statusValidasiEff') return effStatus;
    if (key === 'catatan') return String(cur.catatan || '').trim();
    if (key === 'saveState') return dirty ? 'Draft' : effStatus ? 'Tersimpan' : '';
    return String(u[key] || '').trim();
  };

  const scopeUnits = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.logClosing.filter((u) => {
      if (spvFilter !== 'ALL' && u.supervisor !== spvFilter) return false;
      if (tipeMuatanFilter === 'KOSONG' && !isKosongan(u.muatanTerakhir)) return false;
      if (tipeMuatanFilter === 'ISI' && isKosongan(u.muatanTerakhir)) return false;
      if (q) {
        const hay = `${u.noPolice} ${u.driver} ${u.location} ${u.doSaatIni} ${u.muatanTerakhir}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const curVal = hasActiveDo(u.doSaatIni)
        ? 'BOOKED'
        : (drafts[u.noPolice]?.statusValidasi || '');
      if (valFilter === 'PENDING' && curVal) return false;
      if (valFilter === 'DONE' && !curVal) return false;
      if (valFilter === 'DRAFT' && !dirtySet.has(u.noPolice)) return false;
      return true;
    });
  }, [data, spvFilter, tipeMuatanFilter, search, valFilter, drafts, dirtySet]);

  const optionsByColumn = useMemo(() => {
    const out = {};
    FILTER_COLUMNS.forEach((col) => {
      const subset = scopeUnits.filter((u) =>
        FILTER_COLUMNS.every((other) => {
          if (other.key === col.key) return true;
          const active = colFilters[other.key];
          if (!active || active.length === 0) return true;
          return active.includes(getColumnValue(u, other.key));
        })
      );
      out[col.key] = Array.from(
        new Set(subset.map((u) => getColumnValue(u, col.key)))
      ).sort();
    });
    return out;
  }, [scopeUnits, colFilters, drafts, dirtySet]);

  const filteredUnits = useMemo(() => {
    const list = scopeUnits.filter((u) =>
      FILTER_COLUMNS.every((col) => {
        const active = colFilters[col.key];
        if (!active || active.length === 0) return true;
        return active.includes(getColumnValue(u, col.key));
      })
    );

    if (!sortConfig.key || !sortConfig.dir) return list;
    const col = FILTER_COLUMNS.find((c) => c.key === sortConfig.key);
    return [...list].sort((a, b) =>
      compareValuesByType(
        getColumnValue(a, sortConfig.key),
        getColumnValue(b, sortConfig.key),
        col?.sortType || 'text',
        sortConfig.dir
      )
    );
  }, [scopeUnits, colFilters, sortConfig, drafts, dirtySet]);

  const totalActiveColFilters = useMemo(
    () => Object.values(colFilters).reduce((sum, arr) => sum + (arr ? arr.length : 0), 0),
    [colFilters]
  );

  const stats = useMemo(() => {
    const total = filteredUnits.length;
    let savedDone = 0;
    let draftCount = 0;
    let effDone = 0;
    for (const u of filteredUnits) {
      const isBooked = hasActiveDo(u.doSaatIni);
      const st = isBooked ? 'BOOKED' : (drafts[u.noPolice]?.statusValidasi || '');
      if (st) effDone += 1;
      if (savedMap.get(u.noPolice)?.status) savedDone += 1;
      if (dirtySet.has(u.noPolice)) draftCount += 1;
    }
    return { total, savedDone, pending: total - effDone, draftCount };
  }, [filteredUnits, drafts, savedMap, dirtySet]);

  const hasActiveFilter =
    spvFilter !== 'ALL' ||
    tipeMuatanFilter !== 'ALL' ||
    search.trim() !== '' ||
    valFilter !== 'ALL' ||
    totalActiveColFilters > 0 ||
    !!sortConfig.dir;

  const setColumnFilter = (key, values) => {
    setColFilters((prev) => ({ ...prev, [key]: values }));
  };

  const handleSortChange = (key, dir) => {
    setSortConfig({ key: dir ? key : null, dir });
  };

  if (loading && !data) return <div className="p-6 text-sm">Memuat Daily Card Unit Bandung...</div>;

  return (
    <div className="min-h-screen bg-slate-100 pb-28 md:pb-8 p-3 md:p-6 text-slate-900">
      <div className="max-w-[1560px] mx-auto space-y-3 md:space-y-4">
        <div className="bg-white rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg md:text-xl font-bold">Daily Card Unit Bandung</h1>
            <p className="text-xs text-slate-500">
              <b>{data?.server?.value || '-'}</b>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fetchData('snapshotNow', true)}
              disabled={loading || saving || resetting}
              className="px-3 py-2 rounded-lg border text-xs md:text-sm font-medium hover:bg-slate-50 disabled:opacity-40"
            >
              {loading ? 'Syncing...' : 'Refresh & Tarik DB'}
            </button>
            <button
              type="button"
              onClick={handleArchiveAndReset}
              disabled={loading || saving || resetting}
              className="px-3 py-2 rounded-lg border border-rose-300 bg-rose-50 text-rose-800 text-xs md:text-sm font-semibold hover:bg-rose-100 disabled:opacity-40"
            >
              {resetting ? 'Resetting...' : 'Arsip & Reset'}
            </button>
            {dirtyItems.length > 0 && (
              <button
                type="button"
                onClick={handleDiscardDrafts}
                disabled={saving || resetting}
                className="hidden md:inline-flex px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-sm font-semibold"
              >
                Buang Draft ({dirtyItems.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveBatch}
              disabled={saving || resetting || !dirtyItems.length}
              className="hidden md:inline-flex px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold disabled:opacity-40"
            >
              {saving ? 'Menyimpan...' : `Simpan Validasi (${dirtyItems.length})`}
            </button>
          </div>
        </div>

        {dirtyItems.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl px-4 py-2.5 text-xs md:text-sm flex flex-wrap items-center justify-between gap-2">
            <span>
              <b>{dirtyItems.length} perubahan belum tersimpan ke Sheet</b> (draft).
            </span>
            <button
              type="button"
              onClick={handleSaveBatch}
              disabled={saving}
              className="px-3 py-1 rounded-lg bg-amber-900 text-white text-xs font-semibold"
            >
              {saving ? 'Menyimpan...' : 'Simpan Sekarang'}
            </button>
          </div>
        )}

        {toast && <div className="bg-slate-900 text-white text-sm px-4 py-2.5 rounded-lg">{toast}</div>}

        <div className="space-y-1.5">
          {hasActiveFilter && (
            <div className="flex items-center justify-between text-xs text-slate-600 px-1">
              <span>
                Summary sesuai filter (<b>{filteredUnits.length}</b> baris)
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSpvFilter('ALL');
                  setValFilter('ALL');
                  setTipeMuatanFilter('ALL');
                  setColFilters({});
                  setSortConfig({ key: null, dir: null });
                }}
                className="text-blue-700 font-semibold hover:underline"
              >
                Reset Filter
              </button>
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3">
            <div className="bg-white rounded-xl p-3 shadow-sm">
              <div className="text-[11px] md:text-xs text-slate-500">Total Unit</div>
              <div className="text-xl md:text-2xl font-bold">{stats.total}</div>
            </div>
            <div className="bg-white rounded-xl p-3 shadow-sm">
              <div className="text-[11px] md:text-xs text-slate-500">Tersimpan di Sheet</div>
              <div className="text-xl md:text-2xl font-bold text-emerald-700">{stats.savedDone}</div>
            </div>
            <div className="bg-white rounded-xl p-3 shadow-sm">
              <div className="text-[11px] md:text-xs text-slate-500">Pending</div>
              <div className="text-xl md:text-2xl font-bold text-amber-700">{stats.pending}</div>
            </div>
            <div
              className={`rounded-xl p-3 shadow-sm border ${
                stats.draftCount > 0 ? 'bg-amber-50 border-amber-300' : 'bg-white border-transparent'
              }`}
            >
              <div className="text-[11px] md:text-xs text-amber-900 font-medium">Draft (Belum Save)</div>
              <div className="text-xl md:text-2xl font-bold text-amber-800">{stats.draftCount}</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Nopol / Driver / Location / DO..."
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <select
            value={spvFilter}
            onChange={(e) => setSpvFilter(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">Semua Supervisor</option>
            {supervisors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={valFilter}
            onChange={(e) => setValFilter(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">Semua Status Validasi</option>
            <option value="DRAFT">Draft (Belum Save)</option>
            <option value="PENDING">Pending Validasi</option>
            <option value="DONE">Sudah Tervalidasi</option>
          </select>
          <select
            value={tipeMuatanFilter}
            onChange={(e) => setTipeMuatanFilter(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">Tipe Muatan (Semua)</option>
            <option value="ISI">ISI</option>
            <option value="KOSONG">KOSONG</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="md:hidden inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700"
          >
            Filter & Urut Kolom
            {(totalActiveColFilters > 0 || sortConfig.dir) && (
              <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">
                {totalActiveColFilters + (sortConfig.dir ? 1 : 0)}
              </span>
            )}
          </button>
        </div>

        <div className="md:hidden space-y-2.5">
          {filteredUnits.map((u) => {
            const cur = drafts[u.noPolice] || { statusValidasi: '', catatan: '' };
            const isBooked = hasActiveDo(u.doSaatIni);
            const dirty = dirtySet.has(u.noPolice);
            const kosong = isKosongan(u.muatanTerakhir);
            const isOpen = !!expandedCards[u.noPolice];
            return (
              <div
                key={u.noPolice}
                className={`bg-white rounded-xl p-3.5 shadow-sm space-y-2.5 ${
                  kosong
                    ? 'border-2 border-red-300'
                    : dirty
                    ? 'border border-amber-400 ring-1 ring-amber-200'
                    : 'border border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-base">{u.noPolice}</div>
                    <div className="text-xs text-slate-500">
                      {u.driver || '-'} · {u.tipeUnit || '-'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {dirty && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                        DRAFT
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                        String(u.entitas).toUpperCase() === 'GRAHA'
                          ? 'bg-blue-100 text-blue-900'
                          : 'bg-orange-100 text-orange-900'
                      }`}
                    >
                      {u.entitas || '-'}
                    </span>
                  </div>
                </div>
                <div className="text-xs bg-slate-50 rounded-lg p-2 space-y-1">
                  <div className="flex justify-between">
                    <span>
                      <b>TS:</b> {u.supervisor || '-'}
                    </span>
                    <span className="font-semibold">Dur: {cleanDuration(u.duration)}</span>
                  </div>
                  <div>
                    <b>Status TMS:</b> {u.activity || '-'}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCards((p) => ({ ...p, [u.noPolice]: !p[u.noPolice] }))
                    }
                    className="text-blue-700 font-medium"
                  >
                    {isOpen ? 'Sembunyikan DO & Location' : 'Lihat DO & Location'}
                  </button>
                  {isOpen && (
                    <div className="pt-1 border-t border-slate-200 space-y-1">
                      <div>
                        <b>Location :</b> {u.location || '-'}
                      </div>
                      <div>
                        <b>DO Saat Ini :</b> {u.doSaatIni || '-'}
                      </div>
                      <div>
                        <b>DO Terakhir :</b> {u.muatanTerakhir || '-'}
                      </div>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  {isBooked ? (
                    <div className="w-full border border-indigo-200 bg-indigo-50 text-indigo-900 rounded-lg px-3 py-2 text-sm font-semibold">
                      BOOKED
                    </div>
                  ) : (
                    <select
                      value={cur.statusValidasi}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [u.noPolice]: { ...cur, statusValidasi: e.target.value },
                        }))
                      }
                      className="w-full border rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="">-- Pilih Status Validasi --</option>
                      {(data.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    value={cur.catatan}
                    onChange={(e) =>
                      setDrafts((p) => ({
                        ...p,
                        [u.noPolice]: { ...cur, catatan: e.target.value },
                      }))
                    }
                    placeholder="Catatan singkat (opsional)"
                    className="w-full border rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-800 text-white sticky top-0 z-10">
              <tr>
                {FILTER_COLUMNS.map((col, idx) => (
                  <th
                    key={col.key}
                    className={`px-3 py-2.5 whitespace-nowrap ${
                      col.key === 'durationClean' || col.key === 'saveState' ? 'text-center' : ''
                    }`}
                  >
                    <ColumnHeaderFilter
                      dark
                      label={col.label}
                      options={optionsByColumn[col.key] || []}
                      selected={colFilters[col.key] || []}
                      onChange={(vals) => setColumnFilter(col.key, vals)}
                      sortType={col.sortType || 'text'}
                      sortDir={sortConfig.key === col.key ? sortConfig.dir : null}
                      onSortChange={(dir) => handleSortChange(col.key, dir)}
                      align={idx >= FILTER_COLUMNS.length - 3 ? 'right' : 'left'}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredUnits.map((u) => {
                const cur = drafts[u.noPolice] || { statusValidasi: '', catatan: '' };
                const isBooked = hasActiveDo(u.doSaatIni);
                const dirty = dirtySet.has(u.noPolice);
                const kosong = isKosongan(u.muatanTerakhir);
                const effStatus = isBooked ? 'BOOKED' : cur.statusValidasi;
                return (
                  <tr
                    key={u.noPolice}
                    className={`${dirty ? 'bg-amber-50/70' : 'hover:bg-slate-50'} ${
                      kosong ? 'ring-2 ring-inset ring-red-300' : ''
                    }`}
                  >
                    <td className="px-3 py-2 font-bold align-top">
                      <span
                        className={`px-2 py-0.5 rounded ${
                          String(u.entitas).toUpperCase() === 'GRAHA'
                            ? 'bg-blue-100 text-blue-900'
                            : 'bg-orange-100 text-orange-900'
                        }`}
                      >
                        {u.entitas || '-'}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap align-top">{u.tipeUnit || '-'}</td>
                    <td className="px-3 py-2 font-bold whitespace-nowrap align-top">{u.noPolice}</td>
                    <td className="px-3 py-2 align-top">{u.driver || '-'}</td>
                    <td className="px-3 py-2 whitespace-nowrap align-top">{u.supervisor || '-'}</td>
                    <td className="px-3 py-2 align-top">{u.activity || '-'}</td>
                    <td className="px-3 py-2 text-center whitespace-nowrap font-medium align-top">
                      {cleanDuration(u.duration)}
                    </td>
                    <td className="px-3 py-2 min-w-[180px] max-w-[260px] whitespace-normal break-words align-top">
                      {u.location || '-'}
                    </td>
                    <td className="px-3 py-2 min-w-[170px] max-w-[240px] whitespace-normal break-words align-top">
                      {u.doSaatIni || '-'}
                    </td>
                    <td className="px-3 py-2 min-w-[170px] max-w-[240px] whitespace-normal break-words align-top">
                      {u.muatanTerakhir || '-'}
                    </td>
                    <td className="px-3 py-2 align-top">
                      {isBooked ? (
                        <span className="inline-block px-2.5 py-1 rounded bg-indigo-100 text-indigo-900 font-semibold">
                          BOOKED
                        </span>
                      ) : (
                        <select
                          value={cur.statusValidasi}
                          onChange={(e) =>
                            setDrafts((p) => ({
                              ...p,
                              [u.noPolice]: { ...cur, statusValidasi: e.target.value },
                            }))
                          }
                          className="border rounded px-2 py-1.5 text-xs bg-white min-w-[145px]"
                        >
                          <option value="">-- Pilih Status --</option>
                          {(data.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <input
                        value={cur.catatan}
                        onChange={(e) =>
                          setDrafts((p) => ({
                            ...p,
                            [u.noPolice]: { ...cur, catatan: e.target.value },
                          }))
                        }
                        placeholder="Catatan..."
                        className="border rounded px-2 py-1.5 text-xs min-w-[140px]"
                      />
                    </td>
                    <td className="px-3 py-2 text-center whitespace-nowrap align-top">
                      {dirty ? (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                          Draft
                        </span>
                      ) : effStatus ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-semibold">
                          Tersimpan
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 p-3 shadow-lg flex items-center justify-between gap-2">
        <div className="text-xs">
          <div className="font-semibold text-amber-900">{dirtyItems.length} draft belum save</div>
          <div className="text-slate-500">Pending: {stats.pending}</div>
        </div>
        <div className="flex items-center gap-1.5">
          {dirtyItems.length > 0 && (
            <button
              type="button"
              onClick={handleDiscardDrafts}
              disabled={saving || resetting}
              className="px-3 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold"
            >
              Buang
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveBatch}
            disabled={saving || resetting || !dirtyItems.length}
            className="px-4 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold disabled:opacity-40"
          >
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>

      <MobileColumnFilterDrawer
        isOpen={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        columns={FILTER_COLUMNS}
        filters={colFilters}
        optionsByColumn={optionsByColumn}
        sortConfig={sortConfig}
        onSortChange={handleSortChange}
        onChangeColumn={setColumnFilter}
        onResetAll={() => {
          setColFilters({});
          setSortConfig({ key: null, dir: null });
        }}
      />
    </div>
  );
}