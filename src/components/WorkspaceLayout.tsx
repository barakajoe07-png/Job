import React, { useState } from 'react';
import {
  Briefcase,
  CheckSquare,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { UserProfile } from '../types/portal';

export type NavSection =
  | 'dashboard'
  | 'jobs'
  | 'submissions'
  | 'profile_vault'
  | 'language_test'
  | 'admin';

interface WorkspaceLayoutProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  profile: UserProfile | null;
  isAdmin?: boolean;
  jobsCount?: number;
  voiceCompleted?: boolean;
  activeApplicationsCount: number;
  verifiedDocsCount: number;
  totalDocsCount: number;
  onSignOut: () => void;
  children: React.ReactNode;
}

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Progress & Step-by-Step Help',
  jobs: 'Browse Overseas Jobs',
  submissions: 'My Applications & Status',
  profile_vault: 'Saved Profile & Documents',
  language_test: 'Language Fluency & Voice Test',
  admin: 'Admin Desk & Quick Actions',
};

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  activeSection,
  onSelectSection,
  profile,
  isAdmin = false,
  jobsCount = 41,
  voiceCompleted = false,
  activeApplicationsCount,
  verifiedDocsCount,
  totalDocsCount,
  onSignOut,
  children,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navItems: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: string;
  }[] = [
    { id: 'dashboard', label: 'Progress & Steps', icon: LayoutDashboard },
    {
      id: 'jobs',
      label: 'Browse All Jobs',
      icon: Briefcase,
      count: String(jobsCount),
    },
    {
      id: 'submissions',
      label: 'My Applications',
      icon: CheckSquare,
      count: activeApplicationsCount > 0 ? String(activeApplicationsCount) : undefined,
    },
    {
      id: 'profile_vault',
      label: 'Profile & Documents',
      icon: FileText,
      count: `${verifiedDocsCount}/${totalDocsCount}`,
    },
    {
      id: 'language_test',
      label: 'Language & Voice Test',
      icon: Mic,
      count: voiceCompleted ? 'Done' : 'New',
    },
    ...(isAdmin
      ? [{ id: 'admin' as NavSection, label: 'Admin Desk', icon: ShieldCheck }]
      : []),
  ];

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Left Solid Slate Sidebar Rail (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-slate-200 border-r border-slate-800 z-20">
        <div className="h-16 px-6 flex items-center border-b border-slate-800">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
          >
            DiasporaPath
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full min-h-[42px] flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-emerald-100 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-900">
          <div className="mb-3 px-1">
            <p className="text-sm font-semibold text-white truncate">
              {profile?.fullName || 'Applicant'}
            </p>
            <p className="text-xs text-slate-400 truncate">
              {profile?.email || ''}
            </p>
            <p className="text-xs text-emerald-400 mt-1 truncate">
              {profile?.nationality || 'Kenya'} · {profile?.targetRegion || 'Canada'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[40px] flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] bg-slate-900 text-slate-200 h-full border-r border-slate-800 flex flex-col z-50">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="font-display text-lg font-bold text-white whitespace-nowrap">
                DiasporaPath
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-lg"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap ${
                      isActive
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.count && (
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isActive ? 'text-emerald-100' : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onSignOut}
                className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 h-14 sm:h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                DiasporaPath
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {SECTION_LABELS[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isAdmin && activeSection !== 'admin' && (
              <button
                type="button"
                onClick={() => onSelectSection('admin')}
                className="hidden sm:inline-flex items-center min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Admin Desk
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectSection('jobs')}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse Jobs
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
