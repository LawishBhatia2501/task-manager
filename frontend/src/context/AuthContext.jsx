import { createContext, useState, useContext, useEffect } from 'react';
import auth from '../services/authService';
import { message } from '../utils/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(!!localStorage.getItem('token'));
  const [error, setError] = useState('');
  useEffect(() => {
    function sessionChanged(event) {
      if (event.key === 'token' || event.key === null) window.location.reload();
    }
    window.addEventListener('storage', sessionChanged);
    return () => window.removeEventListener('storage', sessionChanged);
  }, []);
  useEffect(() => {
    if (!checking) return;
    let active = true;
    auth
      .getCurrentUser()
      .then(({ user }) => {
        if (active) {
          setUser(user);
          setChecking(false);
        }
      })
      .catch((err) => {
        if (active) setError(message(err));
      });
    return () => {
      active = false;
    };
  }, [checking]);
  function signIn({ user, token }) {
    localStorage.setItem('token', token);
    setUser(user);
  }
  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setChecking(false);
  }
  if (checking)
    return (
      <main className="center">
        {error ? (
          <section role="alert">
            {error} <button onClick={() => location.reload()}>Retry</button>{' '}
            <button onClick={logout}>Sign out</button>
          </section>
        ) : (
          'Opening workspace…'
        )}
      </main>
    );
  return <AuthContext.Provider value={{ user, signIn, logout }}>{children}</AuthContext.Provider>;
}
