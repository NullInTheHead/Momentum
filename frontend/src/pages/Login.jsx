import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, Play, LoaderCircle } from 'lucide-react';
import { useAction, useAuth } from '../context/hooks';
import { Brand, ErrorNote } from '../components/common';

export default function Login() {
  const { user, notice, explore, authenticate } = useAuth();
  const [signup, setSignup] = useState(false);
  const [reveal, setReveal] = useState(false);
  const action = useAction();
  if (user) return <Navigate to="/dashboard" replace />;

  function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    action.run(async () => {
      if (signup && fields.password !== fields.confirm)
        throw new Error('The passwords don’t match.');
      delete fields.confirm;
      await authenticate(signup ? 'signup' : 'login', fields);
    });
  }
  return (
    <main className="entry">
      <section className="login-form">
        <Brand />
        <div className="login-inner">
          <h1>{signup ? 'Start a routine' : 'Welcome back'}</h1>
          <p>
            {signup
              ? 'Create a free account to save your habits.'
              : 'Sign in to pick up where you left off.'}
          </p>
          <form onSubmit={submit} key={String(signup)}>
            {signup && (
              <label>
                Username
                <input
                  autoComplete="username"
                  name="username"
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[A-Za-z0-9_]{3,30}"
                  placeholder="alex_rivera"
                  title="Use 3 to 30 letters, digits or underscores"
                />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                name="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
                maxLength={191}
              />
            </label>
            <label>
              Password
              <span className="password">
                <input
                  name="password"
                  type={reveal ? 'text' : 'password'}
                  placeholder={signup ? 'At least 8 characters' : 'Enter your password'}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  minLength={signup ? 8 : 1}
                  maxLength={72}
                  required
                />
                <button
                  type="button"
                  aria-label={reveal ? 'Hide password' : 'Show password'}
                  onClick={() => setReveal((v) => !v)}
                >
                  {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            {signup && (
              <label>
                Confirm password
                <input
                  type={reveal ? 'text' : 'password'}
                  name="confirm"
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  required
                />
              </label>
            )}
            <button className="btn wide" disabled={action.busy}>
              {action.busy ? (
                <>
                  <LoaderCircle size={18} className="spin" />
                  Connecting…
                </>
              ) : (
                <>
                  {signup ? 'Create account' : 'Sign in'}
                  <ArrowRight size={19} />
                </>
              )}
            </button>
            <ErrorNote message={action.error || (!action.busy && notice)} />
          </form>
          <p className="switch">
            {signup ? 'Already a member?' : 'New to Momentum?'}{' '}
            <button
              className="text-btn"
              disabled={action.busy}
              onClick={() => {
                action.clear();
                setSignup((s) => !s);
                setReveal(false);
              }}
            >
              {signup ? 'Sign in' : 'Create an account'}
            </button>
          </p>
          <div className="divider">or</div>
          <button className="btn outline wide" onClick={explore} disabled={action.busy}>
            <Play size={16} />
            Explore the demo
          </button>
          <p className="small centered">Sample habits, no account needed.</p>
        </div>
      </section>
      <aside className="login-art" aria-label="Momentum habit tracking illustration">
        <div className="art-copy">
          <span className="art-kicker">
            <i />
            One day at a time
          </span>
          <h2>
            Small steps.
            <br />
            Lasting habits.
          </h2>
        </div>
        <div className="sample-strip" aria-hidden="true">
          <div className="row between">
            <strong>Morning walk</strong>
            <span>5 day streak</span>
          </div>
          <div className="sample-days">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <div key={i}>
                <span>{d}</span>
                <i className={i < 5 ? 'done' : ''}>
                  {i < 5 && <Check strokeWidth={2.8} size={16} />}
                </i>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </main>
  );
}
