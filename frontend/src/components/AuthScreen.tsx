import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  GraduationCap,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound
} from 'lucide-react';
import type { UserRole } from '../lib/types';
import ThemeToggle, { type Theme } from './ThemeToggle';

interface AuthScreenProps {
  busy: boolean;
  error: string | null;
  theme: Theme;
  onToggleTheme: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
}

const demoAccounts: { role: UserRole; label: string; email: string }[] = [
  { role: 'student', label: 'Student', email: 'kabir.menon@student.example.com' },
  { role: 'reviewer', label: 'Reviewer', email: 'meera.reviewer@admissions.example.com' },
  { role: 'admin', label: 'Admin', email: 'admin@admissions.example.com' }
];

export default function AuthScreen({
  busy,
  error,
  theme,
  onToggleTheme,
  onLogin,
  onRegister
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === 'login') {
      await onLogin(email, password);
    } else {
      await onRegister(name, email, password);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-story-inner">
          <a className="brand brand-light" href="/" aria-label="EnrollHub home">
            <span className="brand-mark"><GraduationCap size={22} strokeWidth={2.2} /></span>
            <span>EnrollHub<span className="brand-dot">.</span></span>
          </a>

          <div className="story-copy">
            <div className="eyebrow eyebrow-light"><Sparkles size={14} /> YOUR NEXT CHAPTER STARTS HERE</div>
            <h1>Make room for<br />what’s next.</h1>
            <p>One calm place to apply, keep track, and take your next step with confidence.</p>
            <div className="story-proof">
              <span className="proof-icon"><BookOpenCheck size={18} /></span>
              <span><strong>A simpler way forward</strong><small>Application to admission, all in one place.</small></span>
              <ArrowUpRight size={17} className="proof-arrow" />
            </div>
          </div>

          <div className="auth-art" aria-hidden="true">
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-sun" />
            <div className="art-card art-card-main">
              <span className="art-card-caption">YOUR APPLICATION</span>
              <div className="art-card-status"><span className="status-dot" /> Moving forward</div>
              <div className="art-progress"><span /></div>
              <div className="art-card-bottom"><span>Application progress</span><strong>68%</strong></div>
            </div>
            <div className="art-card art-card-note">
              <span className="note-check"><ShieldCheck size={17} /></span>
              <span><strong>All in one place</strong><small>Documents, updates & more</small></span>
            </div>
            <div className="art-star star-one">✳</div>
            <div className="art-star star-two">✦</div>
          </div>

          <div className="story-footer"><span>Thoughtful admissions, made simple.</span><span>01 — 04</span></div>
        </div>
      </section>

      <section className="auth-main">
        <div className="auth-topline">
          <span>Student admissions portal</span>
          <div className="auth-topline-actions">
            <span className="secure-label"><LockKeyhole size={13} /> Secure access</span>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>

        <div className="auth-card-wrap">
          <div className="auth-heading">
            <span className="auth-icon"><UserRound size={20} /></span>
            <p className="eyebrow">WELCOME TO ENROLLHUB</p>
            <h2>{mode === 'login' ? 'Good to have you back.' : 'Let’s get you started.'}</h2>
            <p className="auth-subtitle">
              {mode === 'login'
                ? 'Sign in to pick up right where you left off.'
                : 'Create your student account and begin your application.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={(event) => void submit(event)}>
            {mode === 'register' && (
              <label className="field">
                <span>Full name</span>
                <div className="input-wrap">
                  <UserRound size={17} />
                  <input
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    minLength={2}
                    maxLength={120}
                    required
                  />
                </div>
              </label>
            )}
            <label className="field">
              <span>Email address</span>
              <div className="input-wrap">
                <Mail size={17} />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
            </label>
            <label className="field">
              <span>Password</span>
              <div className="input-wrap">
                <LockKeyhole size={17} />
                <input
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  minLength={mode === 'login' ? 1 : 8}
                  maxLength={128}
                  required
                />
              </div>
            </label>

            {error && <div className="form-error" role="alert">{error}</div>}

            <button className="button button-primary auth-submit" disabled={busy} type="submit">
              {busy ? 'Please wait…' : mode === 'login' ? 'Sign in to your account' : 'Create student account'}
              {!busy && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="auth-switch">
            {mode === 'login' ? 'New to EnrollHub?' : 'Already have an account?'}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
              }}
            >
              {mode === 'login' ? 'Create account' : 'Sign in'}
            </button>
          </div>

          <div className="demo-divider"><span /> <small>OR TRY A DEMO ACCOUNT</small> <span /></div>
          <div className="demo-buttons">
            {demoAccounts.map((account) => (
              <button
                className={`demo-button demo-${account.role}`}
                disabled={busy}
                key={account.role}
                onClick={() => void onLogin(account.email, 'password')}
                type="button"
              >
                <span className="demo-avatar">
                  {account.role === 'student' ? <GraduationCap size={16} /> : account.role === 'reviewer' ? <BookOpenCheck size={15} /> : <ShieldCheck size={15} />}
                </span>
                <span>{account.label}<small>Demo</small></span>
                <ArrowRight size={15} className="demo-arrow" />
              </button>
            ))}
          </div>
          <p className="demo-footnote">Demo password for all roles: <strong>password</strong></p>
        </div>

        <div className="auth-bottomline">
          <span>© 2026 EnrollHub Admissions</span>
          <span>Need help? <a href="mailto:admissions@example.com">Contact admissions</a></span>
        </div>
      </section>
    </main>
  );
}
