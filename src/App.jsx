import React, { useState } from 'react';
import BandungDashboard from './BandungDashboard';
import AllUnitGrahatransTab from './components/AllUnitGrahatransTab';

const API_URL =
  import.meta.env.VITE_GAS_API_URL ||
  'https://script.google.com/macros/s/AKfycbzPfpKQ2a5N-hIjxi7HbIN1XZXL37jKHeYlc0Rd5le1JFgGIRp8YhpGqs50t6CiKkqHZg/exec';

export default function App() {
  const [activeTab, setActiveTab] = useState('bandung');

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b bg-white px-4 py-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('bandung')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            activeTab === 'bandung'
              ? 'bg-slate-900 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Daily Card Bandung
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('all-unit-grahatrans')}
          className={`rounded px-3 py-1.5 text-sm font-medium ${
            activeTab === 'all-unit-grahatrans'
              ? 'bg-slate-900 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          All Unit Grahatrans
        </button>
      </nav>

      {activeTab === 'bandung' && <BandungDashboard />}

      {activeTab === 'all-unit-grahatrans' && (
        <AllUnitGrahatransTab
          apiUrl={API_URL}
          isActive={activeTab === 'all-unit-grahatrans'}
        />
      )}
    </div>
  );
}