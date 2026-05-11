import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './store/AuthContext';
import LoginPage from './components/auth/LoginPage';
import RegisterPage from './components/auth/RegisterPage';
import BoardPage from './pages/BoardPage';
import SharedBoardPage from './pages/SharedBoardPage';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="auth-loading">Loading…</div>;
  return user ? <>{children}</> : <Navigate to="/login" replace/>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login"    element={<LoginPage/>}/>
      <Route path="/register" element={<RegisterPage/>}/>
      <Route path="/share/:token" element={<SharedBoardPage/>}/>
      <Route path="/*" element={
        <PrivateRoute>
          <BoardPage/>
        </PrivateRoute>
      }/>
    </Routes>
  );
}
