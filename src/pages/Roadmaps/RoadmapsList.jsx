import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ListSkeleton } from '@/components/PageSkeleton';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  ROADMAP_STATUSES,
  ROADMAP_STATUS_STYLES,
  LEARNING_STYLES,
  BUDGET_OPTIONS,
} from '@/lib/careerConstants';

export const route = { path: '/roadmaps', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'Map',
  label: 'Roadmaps',
  section: 'Planning',
  profiles: null,
  order: 30,
  count: { table: 'roadmaps_c', where: null },
};

const { eq, contains, and, or } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'career_goal_c',
  'timeframe_months_c',
  'learning_style_c',
  'budget_c',
  'progress_c',
  'status_c',
];

const EMPTY_FORM = {
  Name: '',
  career_goal_c: '',
  timeframe_months_c: '6',
  learning_style_c: 'Hands-on',
  budget_c: 'Free',
  progress_c: '0',
  status_c: 'Active',
};

export default function RoadmapsList() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const { data, loading, error, run: refetchRoadmaps } = useFetch(() => {
    const filters = [];
    if (statusFilter !== 'all') filters.push(eq('status_c', statusFilter));
    if (search.trim()) {
      filters.push(
        or(
          contains('Name', search.trim()),
          contains('career_goal_c', search.trim())
        )
      );
    }

    let q = sdk.table('roadmaps_c').select(FIELDS);
    if (filters.length) q = q.where(and(...filters));

    return q
      .orderByDesc('ModifiedOn')
      .page(page, 12)
      .fetch()
      .then((r) => {
        if (!r.success) throw new Error(r.message);
        return { rows: r.data ?? [], total: r.total ?? 0, hasMore: r.hasMore };
      });
  }, [search, statusFilter, page]);

  const rows = data?.rows ?? [];
  const firstLoad = loading && data === undefined;

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('roadmaps_c').create({
        Name: form.Name.trim(),
        career_goal_c: form.career_goal_c.trim(),
        timeframe_months_c: Number(form.timeframe_months_c) || 6,
        learning_style_c: form.learning_style_c,
        budget_c: form.budget_c,
        progress_c: Number(form.progress_c) || 0,
        status_c: form.status_c,
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Roadmap created');
      setOpen(false);
      setForm(EMPTY_FORM);
      refetchRoadmaps();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Career Roadmaps</h1>
          <p className="text-sm text-muted-foreground">
            Structured learning tracks tailored to your target role and timeframe.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <ApperIcon name="Plus" size={16} />
              <span>New Roadmap</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-heading">Create Career Roadmap</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="rm-name">Roadmap Title *</Label>
                <Input
                  id="rm-name"
                  required
                  placeholder="e.g. Backend Engineering 4-Month Sprint"
                  value={form.Name}
                  onChange={(e) => setForm((p) => ({ ...p, Name: e.target.value }))}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rm-goal">Career Goal *</Label>
                  <Input
                    id="rm-goal"
                    required
                    placeholder="e.g. Backend Engineer"
                    value={form.career_goal_c}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, career_goal_c: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rm-months">Timeframe (Months) *</Label>
                  <Input
                    id="rm-months"
                    type="number"
                    min={1}
                    max={36}
                    required
                    placeholder="6"
                    value={form.timeframe_months_c}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, timeframe_months_c: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Learning Style</Label>
                  <Select
                    value={form.learning_style_c}
                    onValueChange={(v) =>
                      setForm((p) => ({ ...p, learning_style_c: v }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LEARNING_STYLES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Budget</Label>
                  <Select
                    value={form.budget_c}
                    onValueChange={(v) => setForm((p) => ({ ...p, budget_c: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BUDGET_OPTIONS.map((b) => (
                        <SelectItem key={b} value={b}>
                          {b}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select
                    value={form.status_c}
                    onValueChange={(v) => setForm((p) => ({ ...p, status_c: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROADMAP_STATUSES.map((st) => (
                        <SelectItem key={st} value={st}>
                          {st}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <ApperIcon name="LoaderCircle" size={16} className="animate-spin" />
                      <span>Creating…</span>
                    </>
                  ) : (
                    'Create Roadmap'
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <ApperIcon
            name="Search"
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            className="pl-9"
            placeholder="Search roadmaps by title or career goal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {ROADMAP_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-center justify-between py-4">
            <span className="text-sm text-destructive">{error}</span>
            <Button size="sm" variant="outline" onClick={refetchRoadmaps}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {firstLoad ? (
        <ListSkeleton rows={4} />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <ApperIcon name="Map" size={28} className="mx-auto text-muted-foreground" />
            <p className="font-medium">No roadmaps found</p>
            <p className="text-sm text-muted-foreground">
              Create a roadmap to organize your milestones and track completion.
            </p>
            <Button onClick={() => setOpen(true)}>Create Roadmap</Button>
          </CardContent>
        </Card>
      ) : (
        <div
          aria-busy={loading}
          className={cn(
            'grid gap-4 md:grid-cols-2 transition-opacity',
            loading && 'pointer-events-none opacity-60'
          )}
        >
          {rows.map((rm) => (
            <Link key={rm.Id} to={`/roadmaps/${rm.Id}`} className="block">
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="pt-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-heading text-lg font-bold truncate">{rm.Name}</h2>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        Goal: {rm.career_goal_c}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn('shrink-0', ROADMAP_STATUS_STYLES[rm.status_c])}
                    >
                      {rm.status_c}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Completion</span>
                      <span className="font-semibold">{rm.progress_c ?? 0}%</span>
                    </div>
                    <Progress value={rm.progress_c ?? 0} className="h-2" />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border text-xs text-muted-foreground">
                    <span>{rm.timeframe_months_c} months</span>
                    <span>·</span>
                    <span>{rm.learning_style_c}</span>
                    <span>·</span>
                    <span>{rm.budget_c}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
