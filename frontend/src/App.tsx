import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MainLayout } from './components/layout/MainLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { AdminAuthGuard } from './components/auth/AdminAuthGuard';
import { ChatPage } from './pages/ChatPage';
import { AdminKnowledgePage } from './pages/AdminKnowledgePage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { AdminLoginPage } from './pages/AdminLoginPage';

export default function App() {
  return (
    <BrowserRouter basename="/rag_project">
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<ChatPage />} />
        </Route>

        <Route path="admin">
          <Route path="login" element={<AdminLoginPage />} />
          <Route element={<AdminAuthGuard />}>
            <Route element={<AdminLayout />}>
              <Route index element={<Navigate to="knowledge" replace />} />
              <Route path="knowledge" element={<AdminKnowledgePage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<ChatPage />} />
      </Routes>
    </BrowserRouter>
  );
}
