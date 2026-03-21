import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { MainLayout } from './components/layout/MainLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { ChatPage } from './pages/ChatPage';
import { AdminKnowledgePage } from './pages/AdminKnowledgePage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';

export default function App() {
  return (
    <BrowserRouter basename="/rag_project">
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<ChatPage />} />
        </Route>

        <Route path="admin" element={<AdminLayout />}>
          <Route path="knowledge" element={<AdminKnowledgePage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<ChatPage />} />
      </Routes>
    </BrowserRouter>
  );
}
