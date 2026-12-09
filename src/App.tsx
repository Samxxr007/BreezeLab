// BreezeLab 2.0 – Router Configuration

import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { SimulationProvider } from './state/simulationStore';
import { AppLayout } from './components/layout/AppLayout';
import { BreezePreloader } from './components/shared/BreezePreloader';
import { OverviewPage } from './pages/OverviewPage';
import { SimulationPage } from './pages/SimulationPage';
import { SourcesPage } from './pages/SourcesPage';
import { AtmosphericPage } from './pages/AtmosphericPage';
import { VectorAnalysisPage } from './pages/VectorAnalysisPage';
import { HotspotPage } from './pages/HotspotPage';
import { MonitoringPage } from './pages/MonitoringPage';
import { ScenariosPage } from './pages/ScenariosPage';
import { ReportsPage } from './pages/ReportsPage';
import { MathematicsPage } from './pages/MathematicsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [showPreloader, setShowPreloader] = useState(true);

  return (
    <SimulationProvider>
      {showPreloader && <BreezePreloader onComplete={() => setShowPreloader(false)} />}
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="simulation" element={<SimulationPage />} />
            <Route path="sources" element={<SourcesPage />} />
            <Route path="weather" element={<AtmosphericPage />} />
            <Route path="analysis" element={<VectorAnalysisPage />} />
            <Route path="hotspots" element={<HotspotPage />} />
            <Route path="monitoring" element={<MonitoringPage />} />
            <Route path="scenarios" element={<ScenariosPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="mathematics" element={<MathematicsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SimulationProvider>
  );
}

export default App;
