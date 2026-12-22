import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Mail, LockKeyhole, UserRound } from 'lucide-react';
import { Brand } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import auth from '../services/authService';
import { message } from '../utils/api';

export default function Auth({ register = false }) {
  const [query] = useSearchParams();
  const { signIn } = useAuth();
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    query.has('expired') ? 'Your session expired. Please sign in again.' : ''
  );
  async function submit(e) {
    e.preventDefault();
    const { name, email, password } = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      signIn(await (register ? auth.register(name, email, password) : auth.login(email, password)));
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <section className="illustration">
        <Brand />
        <div>
          <h1>
            One clear view
            <br />
            of your team’s work.
          </h1>
          <p>Plan projects, share tasks, and see what’s next.</p>
        </div>
      </section>
      <section className="authForm">
        <form onSubmit={submit}>
          <Brand />
          <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
          <p>{register ? 'Set up your TaskFlow workspace.' : 'Sign in to your TaskFlow workspace.'}</p>
          {register && (
            <label>
              Full name
              <span className="field">
                <UserRound />
                <input
                  autoComplete="name"
                  name="name"
                  required
                  placeholder="Alex Morgan"
                  maxLength={80}
                />
              </span>
            </label>
          )}
          <label>
            Email address
            <span className="field">
              <Mail />
              <input
                name="email"
                autoComplete="email"
                type="email"
                required
                placeholder="you@company.com"
              />
            </span>
          </label>
          <label>
            Password
            <span className="field">
              <LockKeyhole />
              <input
                type={visible ? 'text' : 'password'}
                name="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 8 : 1}
                required
                placeholder={register ? 'At least 8 characters' : 'Enter your password'}
              />
              <button
                type="button"
                className="icon"
                onClick={() => show(!visible)}
                aria-label={visible ? 'Hide password' : 'Show password'}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight />
          </button>
          <div className="switch">
            {register ? 'Already have an account?' : 'New to TaskFlow?'}{' '}
            <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create account'}</Link>
          </div>
        </form>
      </section>
    </main>
  );
}
