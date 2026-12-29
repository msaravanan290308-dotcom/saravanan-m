import React, { useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import type { UserProfile } from '../types';

interface ProfileSettingsPageProps {
  profile: UserProfile;
  isDemoMode: boolean;
  onSaveProfile: (updates: Partial<Omit<UserProfile, 'userId' | 'email'>>) => Promise<void>;
  onSignOut: () => void;
}

export function ProfileSettingsPage({
  profile,
  isDemoMode,
  onSaveProfile,
  onSignOut,
}: ProfileSettingsPageProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [collegeName, setCollegeName] = useState(profile.collegeName);
  const [universityName, setUniversityName] = useState(profile.universityName);
  const [department, setDepartment] = useState(profile.department);
  const [degree, setDegree] = useState(profile.degree);
  const [yearOfStudy, setYearOfStudy] = useState(profile.yearOfStudy);
  const [defaultSemester, setDefaultSemester] = useState(profile.defaultSemester);
  const [defaultExamPattern, setDefaultExamPattern] = useState(profile.defaultExamPattern);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setSaveError(null);
    try {
      await onSaveProfile({
        displayName,
        collegeName,
        universityName,
        department,
        degree,
        yearOfStudy,
        defaultSemester,
        defaultExamPattern,
      });
      setSaved(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">Profile &amp; Settings</h2>
        <p className="mt-1 text-sm text-slate-600">
          Manage your default student details, account privacy, and beginner setup instructions.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Account Email</label>
            <input
              type="text"
              disabled
              value={isDemoMode ? 'Sample workspace (not signed in)' : profile.email}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500"
            />
          </div>
          <div>
            <label htmlFor="prof-college" className="block text-sm font-medium text-slate-700 mb-1.5">
              Default College
            </label>
            <input
              id="prof-college"
              type="text"
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label htmlFor="prof-uni" className="block text-sm font-medium text-slate-700 mb-1.5">
              Default University
            </label>
            <input
              id="prof-uni"
              type="text"
              value={universityName}
              onChange={(e) => setUniversityName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label htmlFor="prof-dept" className="block text-sm font-medium text-slate-700 mb-1.5">
              Department
            </label>
            <input
              id="prof-dept"
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label htmlFor="prof-sem" className="block text-sm font-medium text-slate-700 mb-1.5">
              Default Semester
            </label>
            <input
              id="prof-sem"
              type="text"
              value={defaultSemester}
              onChange={(e) => setDefaultSemester(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <div>
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Check className="w-4 h-4" /> Settings saved
              </span>
            )}
            {saveError && (
              <span role="alert" className="text-xs font-medium text-red-700">
                {saveError}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              {isDemoMode ? 'Sign In' : 'Sign Out'}
            </button>
          </div>
        </div>
      </form>

      {/* Privacy & Beginner Setup Reference */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-blue-700 font-display text-base font-semibold">
          <ShieldCheck className="w-5 h-5" />
          <span>Data Privacy &amp; Setup Overview</span>
        </div>
        <div className="text-xs text-slate-600 leading-relaxed space-y-2.5">
          <p>
            <strong className="text-slate-900">Account Isolation:</strong> All saved subjects,
            uploaded document text, analyses, and study lists are scoped strictly to your signed-in
            account under Firestore security rules.
          </p>
          <p>
            <strong className="text-slate-900">AI Document Processing:</strong> Uploaded PDFs and
            images are processed through backend server routes so API credentials remain private on
            the server and never enter browser code.
          </p>
          <p>
            <strong className="text-slate-900">Optional Email/Password Login:</strong> Google
            Sign-In is active out of the box. If you also want email/password accounts, enable the
            Email/Password sign-in provider under Firebase Console → Authentication → Sign-in method.
          </p>
          <p>
            <strong className="text-slate-900">Deployment:</strong> Build the frontend with{' '}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">npm run build</code> and
            start the server with{' '}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">npm start</code> with{' '}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code>{' '}
            configured in your environment.
          </p>
        </div>
      </section>
    </div>
  );
}
