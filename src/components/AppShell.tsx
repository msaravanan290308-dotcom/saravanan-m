import React, { useState } from 'react';
import {
  BookmarkCheck,
  Building2,
  FileBarChart2,
  LayoutDashboard,
  Layers3,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import type { PageId, Subject } from '../types';
import { BrandIcon, BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  userDisplayName: string;
  userEmail: string;
  isDemoMode: boolean;
  activeSubject: Subject | null;
  subjects: Subject[];
  onSelectSubject: (subjectId: string) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'college', label: 'My College & Details', icon: Building2 },
  { id: 'upload', label: 'Upload Materials', icon: Upload },
  { id: 'results', label: 'Analysis Results', icon: FileBarChart2 },
  { id: 'units', label: 'Unit-Wise Questions', icon: Layers3 },
  { id: 'chat', label: 'AI Study Chat', icon: MessageSquareText },
  { id: 'saved', label: 'Saved & History', icon: BookmarkCheck },
  { id: 'profile', label: 'Profile & Settings', icon: Settings },
];

export function AppShell({
  currentPage,
  onNavigate,
  userDisplayName,
  userEmail,
  isDemoMode,
  activeSubject,
  subjects,
  onSelectSubject,
  onSignOut,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeLabel = NAV_ITEMS.find((i) => i.id === currentPage)?.label || 'Workspace';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            setMobileOpen(false);
          }}
          aria-label="StudyMate AI Dashboard"
          className="cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-transform duration-150 hover:scale-[1.02]"
        >
          <BrandLogo variant="light" size="md" />
        </button>
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Subject Switcher */}
      <div className="px-4 py-4 border-b border-slate-200">
        <label htmlFor="sidebar-subject" className="block text-xs font-medium text-slate-500 mb-1.5">
          Active Subject
        </label>
        <select
          id="sidebar-subject"
          value={activeSubject?.id || ''}
          onChange={(e) => {
            if (e.target.value) onSelectSubject(e.target.value);
          }}
          className="w-full h-9 px-2.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
        >
          {subjects.length === 0 && <option value="">No subject saved yet</option>}
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.subjectCode} · {s.subjectName}
            </option>
          ))}
        </select>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200">
        <div className="mb-3">
          <p className="text-sm font-semibold text-slate-900 truncate">{userDisplayName}</p>
          <p className="text-xs text-slate-500 truncate">
            {isDemoMode ? 'Sample Workspace Mode' : userEmail}
          </p>
        </div>
        <div className="space-y-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isDemoMode ? 'Exit Demo / Sign In' : 'Sign Out'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 max-w-[85vw] h-full shadow-xl">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="sm:hidden inline-flex rounded-[26%] shadow-[0_2px_8px_rgba(29,78,216,0.22)]">
                <BrandIcon size={24} />
              </span>
              <span className="text-slate-400 hidden sm:inline">StudyMate</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">{activeLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isDemoMode && (
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="hidden sm:inline text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
              >
                Sample Mode · Sign in to save
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="px-3.5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Upload PDF
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
