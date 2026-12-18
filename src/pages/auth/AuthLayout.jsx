import { APP_CONFIG } from '@/config/app.config';
import ApperIcon from '@/components/ApperIcon';

export default function AuthLayout({ children, title, description, icon }) {
  return (
    <div className="min-h-svh grid lg:grid-cols-2 bg-background text-foreground">
      <aside className="hidden lg:flex flex-col justify-between bg-sidebar text-sidebar-foreground p-10 border-r border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <ApperIcon name={APP_CONFIG.icon} size={22} />
          </div>
          <div>
            <p className="font-heading text-xl font-bold tracking-tight">{APP_CONFIG.name}</p>
            <p className="text-xs text-sidebar-foreground/70">Sensei Career Intelligence</p>
          </div>
        </div>

        <div className="space-y-6 max-w-md">
          <div className="inline-flex items-center gap-2 rounded-full border border-sidebar-border bg-sidebar-accent px-3 py-1 text-xs font-medium text-sidebar-accent-foreground">
            <ApperIcon name="Sparkles" size={14} />
            <span>Built for students &amp; career switchers</span>
          </div>
          <h1 className="font-heading text-4xl font-bold leading-tight">
            Turn skill gaps into a clear, daily career plan.
          </h1>
          <p className="text-sm leading-relaxed text-sidebar-foreground/75">
            Track your placement readiness, tailor resumes to target roles, explore top colleges, and follow step-by-step learning milestones.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-4">
              <p className="font-heading text-2xl font-bold text-highlight">4-Pillar</p>
              <p className="text-xs text-sidebar-foreground/70 mt-1">Readiness &amp; skill gap scoring</p>
            </div>
            <div className="rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-4">
              <p className="font-heading text-2xl font-bold text-highlight">AI Coach</p>
              <p className="text-xs text-sidebar-foreground/70 mt-1">Role-aware career guidance</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-sidebar-foreground/60">
          {APP_CONFIG.name} · Powered by Apper
        </p>
      </aside>

      <main className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <ApperIcon name={icon ?? APP_CONFIG.icon} size={18} />
            </div>
            <span className="font-heading text-lg font-bold">{APP_CONFIG.name}</span>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-heading text-2xl font-bold tracking-tight">{title}</h2>
            {description && (
              <p className="text-sm text-muted-foreground">{description}</p>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card text-card-foreground p-6 shadow-sm">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
