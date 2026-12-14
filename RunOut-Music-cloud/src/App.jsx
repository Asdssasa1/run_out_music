import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Catalog from './pages/Catalog.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Editor from './pages/Editor.jsx';
import ReleasePage from './pages/ReleasePage.jsx';
import Scene from './pages/Scene.jsx';
import Settings from './pages/Settings.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Catalog />} />
        <Route path="new" element={<Editor />} />
        <Route path="release/:id" element={<ReleasePage />} />
        <Route path="release/:id/edit" element={<Editor />} />
        <Route path="scene" element={<Scene />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Catalog />} />
      </Route>
    </Routes>
  );
}
