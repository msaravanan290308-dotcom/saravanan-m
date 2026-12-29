import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import type { PageId } from '../types';
import { BrandLogo } from './BrandLogo';

interface AuthPagesProps {
  mode: 'login' | 'signup';
  onSwitchMode: (mode: 'login' | 'signup') => void;
  onGoogleSignIn: () => Promise<void>;
  onEnterDemo: () => void;
  onNavigate: (page: PageId) => void;
  authError: string | null;
  isBusy: boolean;
}

export function AuthPages({
  mode,
  onSwitchMode,
  onGoogleSignIn,
  onEnterDemo,
  onNavigate,
  authError,
  isBusy,
}: AuthPagesProps) {
  const [fullName, setFullName] = useState('');
  const [college, setCollege] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const isSignUp = mode === 'signup';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormNotice(null);

    if (isSignUp && fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!email.includes('@') || email.trim().length < 5) {
      setFormError('Please enter a valid college or personal email address.');
      return;
    }
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    setFormNotice(
      'Google Sign-In is already active for instant secure access. To use email and password sign-in directly, enable Email/Password under Authentication in your Firebase Console.'
    );
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-white">
      {/* Left split-screen architectural visual panel */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#0F2942] text-white flex-col justify-between p-12">
        <img
          src="/src/assets/images/auth_study_panel_1798382517290.jpg"
          alt="Modern university library atrium with sunlit geometric arches"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/90 via-[#0F2942]/65 to-[#0B1F3A]/45"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="StudyMate AI Home"
            className="cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 transition-transform duration-150 hover:scale-[1.02]"
          >
            <BrandLogo variant="dark" size="lg" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-100 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </button>
        </div>

        <div className="relative z-10 max-w-md">
          <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-white">
            {isSignUp
              ? 'Turn semesters of scattered PDFs into a focused exam plan.'
              : 'Welcome back. Pick up right where your revision left off.'}
          </h2>
          <p className="mt-4 text-sm text-blue-100 leading-relaxed">
            Keep your college details, uploaded question papers, ranked analyses, and personal study
            list organized securely in one workspace.
          </p>
          <div className="mt-8 pt-6 border-t border-white/20 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-blue-100">
            <span>Private per-student storage</span>
            <span aria-hidden="true">·</span>
            <span>Real AI PDF analysis</span>
            <span aria-hidden="true">·</span>
            <span>Source citations</span>
          </div>
        </div>
      </div>

      {/* Right clean desktop auth form panel */}
      <div className="lg:col-span-6 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 bg-slate-50 lg:bg-white">
        <div className="w-full max-w-[430px] mx-auto bg-white border border-slate-200 lg:border-0 rounded-2xl p-7 sm:p-9 lg:p-0">
          <div className="flex items-center justify-between lg:hidden mb-6">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              aria-label="StudyMate AI Home"
              className="cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <BrandLogo variant="light" size="sm" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Home
            </button>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {isSignUp ? 'Create your account' : 'Sign in to StudyMate'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isSignUp
              ? 'Save your college, semester, and analyzed exam papers securely.'
              : 'Access your saved subjects, study lists, and exam analyses.'}
          </p>

          {/* Segmented mode switch */}
          <div className="mt-6 grid grid-cols-2 p-1 bg-slate-100 rounded-lg" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={!isSignUp}
              onClick={() => {
                setFormError(null);
                setFormNotice(null);
                onSwitchMode('login');
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                !isSignUp
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignUp}
              onClick={() => {
                setFormError(null);
                setFormNotice(null);
                onSwitchMode('signup');
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                isSignUp
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Primary Google SSO button */}
          <button
            type="button"
            disabled={isBusy}
            onClick={onGoogleSignIn}
            className="mt-6 w-full h-12 flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            {isBusy ? 'Connecting...' : 'Continue with Google'}
          </button>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-500 whitespace-nowrap">or use email</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {isSignUp && (
              <>
                <div>
                  <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Arjun Kumar"
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="auth-college" className="block text-sm font-medium text-slate-700 mb-1.5">
                    College Name (optional)
                  </label>
                  <input
                    id="auth-college"
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g., PSG College of Technology"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@college.edu"
                  className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full h-11 pl-10 pr-10 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!isSignUp && (
              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  Remember this device
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setFormNotice(
                      'Use Continue with Google to manage sign-in and password recovery directly through your Google account.'
                    )
                  }
                  className="font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {(formError || authError) && (
              <p
                role="alert"
                className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"
              >
                {formError || authError}
              </p>
            )}

            {formNotice && (
              <p className="text-xs text-blue-900 bg-blue-50 border border-blue-200 rounded-lg p-3 leading-relaxed">
                {formNotice}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors cursor-pointer"
            >
              {isSignUp ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between gap-4 text-xs">
            <span className="text-slate-600">
              {isSignUp ? 'Already have an account?' : 'New to StudyMate AI?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setFormNotice(null);
                  onSwitchMode(isSignUp ? 'login' : 'signup');
                }}
                className="font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {isSignUp ? 'Log in' : 'Sign up'}
              </button>
            </span>

            <button
              type="button"
              onClick={onEnterDemo}
              className="font-semibold text-slate-700 hover:text-blue-700 whitespace-nowrap cursor-pointer"
            >
              Try Demo Workspace
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
