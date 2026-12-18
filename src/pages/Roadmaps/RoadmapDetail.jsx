import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DetailSkeleton } from '@/components/PageSkeleton';
import { formatLocalDate, DATE_FORMATS } from '@/utils/date';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  ROADMAP_STATUSES,
  ROADMAP_STATUS_STYLES,
  LEARNING_STYLES,
  BUDGET_OPTIONS,
  MILESTONE_STATUS_STYLES,
} from '@/lib/careerConstants';
import { recomputeRoadmapProgress } from '@/lib/careerFlow';

export const route = { path: '/roadmaps/:id', layout: 'owner', access: 'authenticated' };

const { eq } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'career_goal_c',
  'timeframe_months_c',
  'learning_style_c',
  'budget_c',
  'progress_c',
  'status_c',
  'CreatedOn',
];

const MILESTONE_FIELDS = ['Id', 'Name', 'phase_c', 'due_date_c', 'priority_c', 'status_c', 'skill_c'];

export default function RoadmapDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [form, setForm] = useState({
    Name: '',
    career_goal_c: '',
    timeframe_months_c: '6',
    learning_style_c: 'Hands-on',
    budget_c: 'Free',
    progress_c: '0',
    status_c: 'Active',
  });

  const { data, loading, error, run: refetchRoadmap } = useFetch(async () => {
    const [rmRes, msRes] = await Promise.all([
      sdk.table('roadmaps_c').select(FIELDS).get(id),
      sdk
        .table('milestones_c')
        .select(MILESTONE_FIELDS)
        .where(eq('roadmap_c', id))
        .orderBy('due_date_c')
        .fetch(),
    ]);
    return {
      roadmap: rmRes.data,
      milestones: msRes.success ? msRes.data ?? [] : [],
    };
  }, [id]);

  const roadmap = data?.roadmap;
  const milestones = data?.milestones ?? [];

  useEffect(() => {
    if (roadmap) {
      setForm({
        Name: roadmap.Name ?? '',
        career_goal_c: roadmap.career_goal_c ?? '',
        timeframe_months_c: String(roadmap.timeframe_months_c ?? 6),
        learning_style_c: roadmap.learning_style_c ?? 'Hands-on',
        budget_c: roadmap.budget_c ?? 'Free',
        progress_c: String(roadmap.progress_c ?? 0),
        status_c: roadmap.status_c ?? 'Active',
      });
    }
  }, [roadmap]);

  async function handleUpdate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('roadmaps_c').update({
        Id: id,
        Name: form.Name.trim(),
        career_goal_c: form.career_goal_c.trim(),
        timeframe_months_c: Number(form.timeframe_months_c) || 6,
        learning_style_c: form.learning_style_c,
        budget_c: form.budget_c,
        progress_c: Math.min(100, Math.max(0, Number(form.progress_c) || 0)),
        status_c: form.status_c,
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Roadmap updated');
      setEditOpen(false);
      refetchRoadmap();
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncProgress() {
    setSyncing(true);
    try {
      const result = await recomputeRoadmapProgress(id);
      if (!result) {
        toast.info('Add milestones to calculate progress');
        return;
      }
      toast.success(
        `Progress set to ${result.progress}% (${result.done} of ${result.total} milestones done)`
      );
      refetchRoadmap();
    } catch (err) {
      toast.error(err?.message || 'Could not update progress');
    } finally {
      setSyncing(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await sdk.table('roadmaps_c').remove(id);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Roadmap deleted');
      navigate('/roadmaps');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/roadmaps">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Roadmaps</span>
        </Link>
      </Button>

      {loading && data === undefined ? (
        <DetailSkeleton />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={refetchRoadmap}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !roadmap ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">Roadmap not found</p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/roadmaps">Return to Roadmaps</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                  {roadmap.Name}
                </h1>
                <Badge
                  variant="outline"
                  className={cn(ROADMAP_STATUS_STYLES[roadmap.status_c])}
                >
                  {roadmap.status_c}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Target Career: {roadmap.career_goal_c}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <ApperIcon name="Pencil" size={15} />
                    <span>Edit</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="font-heading">Edit Roadmap</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleUpdate} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-rm-name">Roadmap Title *</Label>
                      <Input
                        id="edit-rm-name"
                        required
                        value={form.Name}
                        onChange={(e) => setForm((p) => ({ ...p, Name: e.target.value }))}
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-rm-goal">Career Goal *</Label>
                        <Input
                          id="edit-rm-goal"
                          required
                          value={form.career_goal_c}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, career_goal_c: e.target.value }))
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-rm-progress">Progress (%)</Label>
                        <Input
                          id="edit-rm-progress"
                          type="number"
                          min={0}
                          max={100}
                          value={form.progress_c}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, progress_c: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label>Months</Label>
                        <Input
                          type="number"
                          min={1}
                          max={36}
                          value={form.timeframe_months_c}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              timeframe_months_c: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Style</Label>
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
                        <Label>Status</Label>
                        <Select
                          value={form.status_c}
                          onValueChange={(v) =>
                            setForm((p) => ({ ...p, status_c: v }))
                          }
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
                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setEditOpen(false)}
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
                          'Save Changes'
                        )}
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={deleting}>
                    <ApperIcon name="Trash2" size={15} />
                    <span>{deleting ? 'Deleting…' : 'Delete'}</span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete {roadmap.Name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently deletes this roadmap. Linked milestones will remain accessible under Milestones.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          <Card>
            <CardContent className="pt-5 space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Overall Progress</span>
                <span className="font-heading text-xl font-bold text-primary">
                  {roadmap.progress_c ?? 0}%
                </span>
              </div>
              <Progress value={roadmap.progress_c ?? 0} className="h-2.5" />
              <div className="grid gap-4 sm:grid-cols-3 pt-2 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Timeframe</p>
                  <p className="font-medium mt-0.5">{roadmap.timeframe_months_c} months</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Learning Style</p>
                  <p className="font-medium mt-0.5">{roadmap.learning_style_c}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Budget Tier</p>
                  <p className="font-medium mt-0.5">{roadmap.budget_c}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-heading text-lg">
                Linked Milestones ({milestones.length})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleSyncProgress}
                  disabled={syncing}
                >
                  <ApperIcon
                    name={syncing ? 'LoaderCircle' : 'RefreshCw'}
                    size={14}
                    className={syncing ? 'animate-spin' : ''}
                  />
                  <span>Sync Progress</span>
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link to="/milestones">Manage Milestones</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {milestones.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No milestones linked to this roadmap yet.
                </p>
              ) : (
                milestones.map((m) => (
                  <Link
                    key={m.Id}
                    to={`/milestones/${m.Id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 hover:bg-accent transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{m.Name}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.phase_c || 'General'} ·{' '}
                        {m.due_date_c
                          ? formatLocalDate(m.due_date_c, DATE_FORMATS.SHORT)
                          : 'No due date'}
                        {m.skill_c?.Name ? ` · Skill: ${m.skill_c.Name}` : ''}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn('shrink-0', MILESTONE_STATUS_STYLES[m.status_c])}
                    >
                      {m.status_c}
                    </Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
