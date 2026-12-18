import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useOwnerLayoutData } from '@/hooks/useOwnerLayoutData';
import { APP_CONFIG } from '@/config/app.config';
import { cn } from '@/lib/utils';
import ApperIcon from '@/components/ApperIcon';
import UserMenu from '@/components/UserMenu';
import { ErrorBoundary } from '@/components/ui/error-boundary';

export default function OwnerLayout() {
  const {
    user,
    logout,
    homeRoute,
    navItems,
    navGroups,
    initials,
    displayName,
    counts,
  } = useOwnerLayoutData();

  const [mobileOpen, setMobileOpen] = useState(false);

  const grouped = navGroups.length
    ? navGroups
    : [{ label: null, items: navItems }];

  const renderNav = () => (
    <div className="space-y-5">
      {grouped.map((group, idx) => (
        <div key={group.label ?? `group-${idx}`} className="space-y-1">
          {group.label && (
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
              {group.label}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-(--transition-fast)',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                  )
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <ApperIcon name={item.icon ?? 'Circle'} size={17} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {counts[item.to] != null && (
                  <span className="rounded-md bg-sidebar-accent px-1.5 py-0.5 text-[11px] font-semibold text-sidebar-foreground/80">
                    {counts[item.to]}
                  </span>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-svh flex bg-background text-foreground">
      <aside className="hidden lg:flex lg:w-(--spacing-sidebar) lg:shrink-0 lg:flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <div className="flex h-(--spacing-header) items-center gap-2.5 px-4 border-b border-sidebar-border">
          <Link
            to={homeRoute}
            className="flex items-center gap-2.5 font-heading text-lg font-bold tracking-tight text-sidebar-foreground"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
              <ApperIcon name={APP_CONFIG.icon} size={18} />
            </span>
            <span className="truncate">{APP_CONFIG.name}</span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
          {renderNav()}
        </nav>

        <div className="border-t border-sidebar-border p-4">
          <div className="rounded-xl bg-sidebar-accent/60 p-3 text-xs text-sidebar-foreground/80">
            <p className="font-semibold text-sidebar-foreground">Sensei Career Coach</p>
            <p className="mt-0.5 text-sidebar-foreground/65">
              Daily milestones, skill gaps, and tailored resumes.
            </p>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-(--z-sticky) flex h-(--spacing-header) items-center justify-between gap-4 border-b border-border bg-card/90 backdrop-blur px-4 md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-accent lg:hidden"
              aria-label="Toggle navigation"
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              <ApperIcon name={mobileOpen ? 'X' : 'Menu'} size={20} />
            </button>
            <Link
              to={homeRoute}
              className="flex items-center gap-2 font-heading text-base font-bold lg:hidden"
            >
              <ApperIcon name={APP_CONFIG.icon} size={18} className="text-primary" />
              <span className="truncate">{APP_CONFIG.name}</span>
            </Link>
            <span className="hidden lg:inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ApperIcon name="Sparkles" size={14} className="text-highlight" />
              <span>{APP_CONFIG.tagline}</span>
            </span>
          </div>

          <UserMenu
            user={user}
            initials={initials}
            displayName={displayName}
            logout={logout}
          />
        </header>

        {mobileOpen && (
          <nav
            className="border-b border-sidebar-border bg-sidebar text-sidebar-foreground p-4 lg:hidden"
            aria-label="Mobile navigation"
          >
            {renderNav()}
          </nav>
        )}

        <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
