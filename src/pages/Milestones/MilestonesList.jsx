import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import LookupPicker from '@/components/LookupPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
import { formatLocalDate, DATE_FORMATS } from '@/utils/date';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  MILESTONE_STATUSES,
  MILESTONE_STATUS_STYLES,
  PRIORITIES,
  PRIORITY_STYLES,
} from '@/lib/careerConstants';
import { recomputeRoadmapProgress } from '@/lib/careerFlow';

export const route = { path: '/milestones', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'CheckCircle2',
  label: 'Milestones',
  section: 'Planning',
  profiles: null,
  order: 40,
  count: { table: 'milestones_c', where: null },
};

const { eq, contains, and } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'roadmap_c',
  'skill_c',
  'phase_c',
  'due_date_c',
  'priority_c',
  'status_c',
];

const EMPTY_FORM = {
  Name: '',
  roadmap_c: null,
  skill_c: null,
  phase_c: '',
  due_date_c: new Date().toISOString().slice(0, 10),
  priority_c: 'Medium',
  status_c: 'Todo',
  notes_c: '',
};

export default function MilestonesList() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const { data, loading, error, run: refetchMilestones } = useFetch(() => {
    const filters = [];
    if (statusFilter !== 'all') filters.push(eq('status_c', statusFilter));
    if (search.trim()) filters.push(contains('Name', search.trim()));

    let q = sdk.table('milestones_c').select(FIELDS);
    if (filters.length) q = q.where(and(...filters));

    return q
      .orderBy('due_date_c')
      .page(page, 15)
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
    if (!form.roadmap_c) {
      toast.error('Please select a parent roadmap');
      return;
    }
    setSaving(true);
    try {
      const res = await sdk.table('milestones_c').create({
        Name: form.Name.trim(),
        roadmap_c: form.roadmap_c?.Id ?? form.roadmap_c,
        ...(form.skill_c ? { skill_c: form.skill_c?.Id ?? form.skill_c } : {}),
        phase_c: form.phase_c.trim(),
        due_date_c: form.due_date_c || null,
        priority_c: form.priority_c,
        status_c: form.status_c,
        notes_c: form.notes_c.trim(),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      await recomputeRoadmapProgress(form.roadmap_c?.Id ?? form.roadmap_c).catch(() => null);
      toast.success('Milestone added');
      setOpen(false);
      setForm(EMPTY_FORM);
      refetchMilestones();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Milestones</h1>
          <p className="text-sm text-muted-foreground">
            Actionable checkpoints across your active career roadmaps.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <ApperIcon name="Plus" size={16} />
              <span>New Milestone</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-heading">Add Milestone</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ms-name">Milestone Title *</Label>
                <Input
                  id="ms-name"
                  required
                  placeholder="e.g. Build Redis cache benchmark"
                  value={form.Name}
                  onChange={(e) => setForm((p) => ({ ...p, Name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Roadmap *</Label>
                <LookupPicker
                  table="roadmaps_c"
                  searchField="Name"
                  value={form.roadmap_c?.Id ?? form.roadmap_c ?? null}
                  onChange={(id) => setForm((p) => ({ ...p, roadmap_c: id }))}
                  clearable
                />
              </div>
              <div className="space-y-1.5">
                <Label>Linked Skill</Label>
                <LookupPicker
                  table="assessments_c"
                  searchField="Name"
                  value={form.skill_c?.Id ?? form.skill_c ?? null}
                  onChange={(id) => setForm((p) => ({ ...p, skill_c: id }))}
                  clearable
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ms-phase">Phase</Label>
                  <Input
                    id="ms-phase"
                    placeholder="e.g. Phase 2: Backend"
                    value={form.phase_c}
                    onChange={(e) => setForm((p) => ({ ...p, phase_c: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ms-due">Due Date</Label>
                  <Input
                    id="ms-due"
                    type="date"
                    value={form.due_date_c}
                    onChange={(e) => setForm((p) => ({ ...p, due_date_c: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Priority</Label>
                  <Select
                    value={form.priority_c}
                    onValueChange={(v) => setForm((p) => ({ ...p, priority_c: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRIORITIES.map((pr) => (
                        <SelectItem key={pr} value={pr}>
                          {pr}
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
                      {MILESTONE_STATUSES.map((st) => (
                        <SelectItem key={st} value={st}>
                          {st}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ms-notes">Notes</Label>
                <Textarea
                  id="ms-notes"
                  rows={2}
                  placeholder="Acceptance criteria or study links..."
                  value={form.notes_c}
                  onChange={(e) => setForm((p) => ({ ...p, notes_c: e.target.value }))}
                />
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
                      <span>Saving…</span>
                    </>
                  ) : (
                    'Add Milestone'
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
            placeholder="Search milestones..."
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
            {MILESTONE_STATUSES.map((s) => (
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
            <Button size="sm" variant="outline" onClick={refetchMilestones}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {firstLoad ? (
        <ListSkeleton rows={6} />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <ApperIcon name="CheckCircle2" size={28} className="mx-auto text-muted-foreground" />
            <p className="font-medium">No milestones found</p>
            <Button onClick={() => setOpen(true)}>Add Milestone</Button>
          </CardContent>
        </Card>
      ) : (
        <div
          aria-busy={loading}
          className={cn(
            'space-y-2.5 transition-opacity',
            loading && 'pointer-events-none opacity-60'
          )}
        >
          {rows.map((m) => (
            <Link key={m.Id} to={`/milestones/${m.Id}`} className="block">
              <Card className="transition-colors hover:bg-accent/50">
                <CardContent className="py-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{m.Name}</p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {m.roadmap_c?.Name || 'Unassigned roadmap'}
                      {m.phase_c ? ` · ${m.phase_c}` : ''}
                      {m.skill_c?.Name ? ` · Skill: ${m.skill_c.Name}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {m.due_date_c && (
                      <span className="text-xs text-muted-foreground">
                        {formatLocalDate(m.due_date_c, DATE_FORMATS.SHORT)}
                      </span>
                    )}
                    <Badge
                      variant="outline"
                      className={cn(PRIORITY_STYLES[m.priority_c])}
                    >
                      {m.priority_c}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={cn(MILESTONE_STATUS_STYLES[m.status_c])}
                    >
                      {m.status_c}
                    </Badge>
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
