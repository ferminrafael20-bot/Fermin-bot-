import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import LoginPage from '@/pages/LoginPage';
import ClasesGrupalesPage from '@/pages/ClasesGrupalesPage';
import ClasesParticularesPage from '@/pages/ClasesParticularesPage';
import PaquetesPage from '@/pages/PaquetesPage';
import ProfesoresPage from '@/pages/ProfesoresPage';
import TiendaPage from '@/pages/TiendaPage';
import DescuentosPage from '@/pages/DescuentosPage';
import ReservasPage from '@/pages/ReservasPage';
import PagosPage from '@/pages/PagosPage';
import TorneosPage from '@/pages/TorneosPage';
import TorneoDetallePage from '@/pages/TorneoDetallePage';
import GastosPage from '@/pages/GastosPage';
import HonorariosPage from '@/pages/HonorariosPage';
import AsistenciaPage from '@/pages/AsistenciaPage';
import ReporteMensualPage from '@/pages/ReporteMensualPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/clases/grupales" replace />} />
          <Route path="clases/grupales" element={<ClasesGrupalesPage />} />
          <Route path="clases/particulares" element={<ClasesParticularesPage />} />
          <Route path="clases/paquetes" element={<PaquetesPage />} />
          <Route path="profesores" element={<ProfesoresPage />} />
          <Route path="tienda" element={<TiendaPage />} />
          <Route path="descuentos" element={<DescuentosPage />} />
          <Route path="reservas" element={<ReservasPage />} />
          <Route path="pagos" element={<PagosPage />} />
          <Route path="torneos" element={<TorneosPage />} />
          <Route path="torneos/:id" element={<TorneoDetallePage />} />
          <Route path="finanzas/gastos" element={<GastosPage />} />
          <Route path="finanzas/honorarios" element={<HonorariosPage />} />
          <Route path="finanzas/asistencia" element={<AsistenciaPage />} />
          <Route path="finanzas/reporte" element={<ReporteMensualPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
