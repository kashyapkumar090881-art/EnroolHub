import { useEffect, useLayoutEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import AuthScreen from './components/AuthScreen';
import StaffDashboard from './components/StaffDashboard';
import StudentPortal from './components/StudentPortal';
import type { Theme } from './components/ThemeToggle';
import { api, clearToken, getToken, saveToken } from './lib/api';
import type { User } from './lib/types';

export default function App() {
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem('enrollhub-theme') === 'dark' ? 'dark' : 'light'
  );
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('enrollhub-theme', theme);
  }, [theme]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }

    api.currentUser()
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => clearToken())
      .finally(() => setCheckingSession(false));
  }, []);

  async function signIn(email: string, password: string) {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await api.login(email, password);
      saveToken(result.access_token);
      setUser(result.user);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Sign in failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function register(name: string, email: string, password: string) {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await api.register(name, email, password);
      saveToken(result.access_token);
      setUser(result.user);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Registration failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }

  function signOut() {
    clearToken();
    setUser(null);
    setAuthError(null);
  }

  function toggleTheme() {
    setTheme((currentTheme) => currentTheme === 'dark' ? 'light' : 'dark');
  }

  if (checkingSession) {
    return (
      <div className="boot-screen">
        <span className="boot-mark"><GraduationCap size={24} /></span>
        <span>Opening your admissions space…</span>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        busy={authBusy}
        error={authError}
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogin={signIn}
        onRegister={register}
      />
    );
  }

  if (user.role !== 'student') {
    return <StaffDashboard user={user} theme={theme} onToggleTheme={toggleTheme} onSignOut={signOut} />;
  }

  return <StudentPortal user={user} theme={theme} onToggleTheme={toggleTheme} onSignOut={signOut} />;
}
