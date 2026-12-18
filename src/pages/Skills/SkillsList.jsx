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
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  SKILL_LEVEL_STYLES,
  SKILL_SOURCES,
} from '@/lib/careerConstants';

export const route = { path: '/skills', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'Award',
  label: 'Skill Matrix',
  section: 'Career Assets',
  profiles: null,
  order: 25,
  count: { table: 'assessments_c', where: null },
};

const { eq, contains, and } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'category_c',
  'level_c',
  'score_c',
  'target_score_c',
  'source_c',
];

const EMPTY_FORM = {
  Name: '',
  category_c: 'Technical',
  level_c: 'Intermediate',
  score_c: '65',
  target_score_c: '85',
  source_c: 'Self',
};

export default function SkillsList() {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter]);

  const { data, loading, error, run: refetchSkills } = useFetch(() => {
    const filters = [];
    if (categoryFilter !== 'all') filters.push(eq('category_c', categoryFilter));
    if (search.trim()) filters.push(contains('Name', search.trim()));

    let q = sdk.table('assessments_c').select(FIELDS);
    if (filters.length) q = q.where(and(...filters));

    return q
      .orderBy('score_c')
      .page(page, 16)
      .fetch()
      .then((r) => {
        if (!r.success) throw new Error(r.message);
        return { rows: r.data ?? [], total: r.total ?? 0, hasMore: r.hasMore };
      });
  }, [search, categoryFilter, page]);

  const rows = data?.rows ?? [];
  const firstLoad = loading && data === undefined;

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('assessments_c').create({
        Name: form.Name.trim(),
        category_c: form.category_c,
        level_c: form.level_c,
        score_c: Math.min(100, Math.max(0, Number(form.score_c) || 0)),
        target_score_c: Math.min(100, Math.max(0, Number(form.target_score_c) || 85)),
        source_c: form.source_c,
        notes_c: '',
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Skill assessment added');
      setOpen(false);
      setForm(EMPTY_FORM);
      refetchSkills();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Skill Matrix</h1>
          <p className="text-sm text-muted-foreground">
            Compare current proficiency against target role benchmarks.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <ApperIcon name="Plus" size={16} />
              <span>Add Skill</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-heading">Assess New Skill</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="sk-name">Skill Name *</Label>
                <Input
                  id="sk-name"
                  required
                  placeholder="e.g. Kubernetes & Helm"
                  value={form.Name}
                  onChange={(e) => setForm((p) => ({ ...p, Name: e.target.value }))}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select
                    value={form.category_c}
                    onValueChange={(v) => setForm((p) => ({ ...p, category_c: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SKILL_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Proficiency</Label>
                  <Select
                    value={form.level_c}
                    onValueChange={(v) => setForm((p) => ({ ...p, level_c: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SKILL_LEVELS.map((l) => (
                        <SelectItem key={l} value={l}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sk-score">Current (0-100)</Label>
                  <Input
                    id="sk-score"
                    type="number"
                    min={0}
                    max={100}
                    placeholder="65"
                    value={form.score_c}
                    onChange={(e) => setForm((p) => ({ ...p, score_c: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sk-target">Target (0-100)</Label>
                  <Input
                    id="sk-target"
                    type="number"
                    min={0}
                    max={100}
                    placeholder="85"
                    value={form.target_score_c}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, target_score_c: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Source</Label>
                  <Select
                    value={form.source_c}
                    onValueChange={(v) => setForm((p) => ({ ...p, source_c: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SKILL_SOURCES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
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
                      <span>Saving…</span>
                    </>
                  ) : (
                    'Add Skill'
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
            placeholder="Search skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {SKILL_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-center justify-between py-4">
            <span className="text-sm text-destructive">{error}</span>
            <Button size="sm" variant="outline" onClick={refetchSkills}>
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
            <ApperIcon name="Award" size={28} className="mx-auto text-muted-foreground" />
            <p className="font-medium">No skills recorded yet</p>
            <Button onClick={() => setOpen(true)}>Add Skill</Button>
          </CardContent>
        </Card>
      ) : (
        <div
          aria-busy={loading}
          className={cn(
            'grid gap-4 sm:grid-cols-2 transition-opacity',
            loading && 'pointer-events-none opacity-60'
          )}
        >
          {rows.map((skill) => {
            const score = skill.score_c ?? 0;
            const target = skill.target_score_c ?? 85;
            const gap = Math.max(0, target - score);
            return (
              <Link key={skill.Id} to={`/skills/${skill.Id}`} className="block">
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="pt-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-heading text-base font-bold truncate">
                          {skill.Name}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          {skill.category_c} · Source: {skill.source_c}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn('shrink-0', SKILL_LEVEL_STYLES[skill.level_c])}
                      >
                        {skill.level_c}
                      </Badge>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {gap > 0 ? `Gap: -${gap} pts` : 'Target reached'}
                        </span>
                        <span className="font-semibold">
                          {score}% / {target}%
                        </span>
                      </div>
                      <Progress value={score} className="h-2" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
