import { Link, Route, Routes } from 'react-router-dom';
import { Protected } from './lib';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Admin from './pages/Admin';
import Dashboard from './pages/Dashboard';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Auth key="login" mode="login" />} />
      <Route path="/signup" element={<Auth key="signup" mode="signup" />} />
      <Route path="/forgot" element={<Auth key="forgot" mode="forgot" />} />
      <Route path="/reset" element={<Auth key="reset" mode="reset" />} />
      <Route path="/app" element={<Protected><Dashboard /></Protected>} />
      <Route path="/admin" element={<Protected><Admin /></Protected>} />
      <Route path="*" element={<p className="p-8 text-center">Page not found. <Link to="/">Go home</Link></p>} />
    </Routes>
  );
}
