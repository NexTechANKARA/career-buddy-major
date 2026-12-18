import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import LookupPicker from '@/components/LookupPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  MILESTONE_STATUSES,
  MILESTONE_STATUS_STYLES,
  PRIORITIES,
  PRIORITY_STYLES,
} from '@/lib/careerConstants';
import ConnectedActions from '@/components/ConnectedActions';
import {
  afterMilestoneStatusChange,
  describeMilestoneEffects,
  recomputeRoadmapProgress,
  startCoachSession,
} from '@/lib/careerFlow';

export const route = { path: '/milestones/:id', layout: 'owner', access: 'authenticated' };

const FIELDS = [
  'Id',
  'Name',
  'roadmap_c',
  'skill_c',
  'phase_c',
  'due_date_c',
  'priority_c',
  'status_c',
  'notes_c',
];

export default function MilestoneDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busyAction, setBusyAction] = useState(null);
  const [form, setForm] = useState({
    Name: '',
    roadmap_c: null,
    skill_c: null,
    phase_c: '',
    due_date_c: '',
    priority_c: 'Medium',
    status_c: 'Todo',
    notes_c: '',
  });

  const { data: milestone, loading, error, run: refetchMilestone } = useFetch(async () => {
    const res = await sdk.table('milestones_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  useEffect(() => {
    if (milestone) {
      setForm({
        Name: milestone.Name ?? '',
        roadmap_c: milestone.roadmap_c?.Id ?? milestone.roadmap_c ?? null,
        skill_c: milestone.skill_c?.Id ?? milestone.skill_c ?? null,
        phase_c: milestone.phase_c ?? '',
        due_date_c: milestone.due_date_c ?? '',
        priority_c: milestone.priority_c ?? 'Medium',
        status_c: milestone.status_c ?? 'Todo',
        notes_c: milestone.notes_c ?? '',
      });
    }
  }, [milestone]);

  async function handleUpdate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const prevStatus = milestone.status_c;
      const prevRoadmapId = milestone.roadmap_c?.Id ?? milestone.roadmap_c;
      const nextRoadmapId = form.roadmap_c?.Id ?? form.roadmap_c;
      const nextSkillId = form.skill_c?.Id ?? form.skill_c ?? null;
      const res = await sdk.table('milestones_c').update({
        Id: id,
        Name: form.Name.trim(),
        roadmap_c: nextRoadmapId,
        skill_c: nextSkillId,
        phase_c: form.phase_c.trim(),
        due_date_c: form.due_date_c || null,
        priority_c: form.priority_c,
        status_c: form.status_c,
        notes_c: form.notes_c.trim(),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      const effects = await afterMilestoneStatusChange(
        { roadmap_c: nextRoadmapId, skill_c: nextSkillId },
        prevStatus,
        form.status_c
      );
      if (prevRoadmapId && String(prevRoadmapId) !== String(nextRoadmapId)) {
        await recomputeRoadmapProgress(prevRoadmapId).catch(() => null);
      }
      toast.success(describeMilestoneEffects('Milestone updated', effects));
      if (effects.errors.length) toast.warning(effects.errors[0]);
      setEditOpen(false);
      refetchMilestone();
    } finally {
      setSaving(false);
    }
  }

  async function handleCoach() {
    if (!milestone) return;
    setBusyAction('coach');
    try {
      const roadmapId = milestone.roadmap_c?.Id ?? milestone.roadmap_c;
      const rmRes = roadmapId
        ? await sdk.table('roadmaps_c').select(['Id', 'career_goal_c']).get(roadmapId)
        : null;
      const chatId = await startCoachSession({
        title: `Plan: ${milestone.Name}`,
        targetRole: rmRes?.data?.career_goal_c,
        topic: 'Skills',
        initialSummary: `Milestone "${milestone.Name}" is ${milestone.status_c}, due ${milestone.due_date_c || 'unscheduled'}. ${milestone.notes_c || ''}`.trim(),
      });
      toast.success('Opened AI Coach session');
      navigate(`/coach/${chatId}`);
    } catch (err) {
      toast.error(err?.message || 'Could not open AI Coach');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await sdk.table('milestones_c').remove(id);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      await recomputeRoadmapProgress(milestone?.roadmap_c?.Id ?? milestone?.roadmap_c).catch(
        () => null
      );
      toast.success('Milestone deleted');
      navigate('/milestones');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/milestones">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Milestones</span>
        </Link>
      </Button>

      {loading && milestone === undefined ? (
        <DetailSkeleton />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={refetchMilestone}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !milestone ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">Milestone not found</p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/milestones">Return to Milestones</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                  {milestone.Name}
                </h1>
                <Badge
                  variant="outline"
                  className={cn(MILESTONE_STATUS_STYLES[milestone.status_c])}
                >
                  {milestone.status_c}
                </Badge>
                <Badge
                  variant="outline"
                  className={cn(PRIORITY_STYLES[milestone.priority_c])}
                >
                  {milestone.priority_c}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Roadmap: {milestone.roadmap_c?.Name || 'Unassigned'}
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
                    <DialogTitle className="font-heading">Edit Milestone</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleUpdate} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label>Title *</Label>
                      <Input
                        required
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
                        onChange={(val) => setForm((p) => ({ ...p, roadmap_c: val }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Linked Skill</Label>
                      <LookupPicker
                        table="assessments_c"
                        searchField="Name"
                        value={form.skill_c?.Id ?? form.skill_c ?? null}
                        onChange={(val) => setForm((p) => ({ ...p, skill_c: val }))}
                        clearable
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Phase</Label>
                        <Input
                          value={form.phase_c}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, phase_c: e.target.value }))
                          }
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Due Date</Label>
                        <Input
                          type="date"
                          value={form.due_date_c}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, due_date_c: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Priority</Label>
                        <Select
                          value={form.priority_c}
                          onValueChange={(v) =>
                            setForm((p) => ({ ...p, priority_c: v }))
                          }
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
                          onValueChange={(v) =>
                            setForm((p) => ({ ...p, status_c: v }))
                          }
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
                      <Label>Notes</Label>
                      <Textarea
                        rows={3}
                        value={form.notes_c}
                        onChange={(e) => setForm((p) => ({ ...p, notes_c: e.target.value }))}
                      />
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
                    <AlertDialogTitle>Delete {milestone.Name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes this milestone from your roadmap.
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
            <CardHeader>
              <CardTitle className="font-heading text-lg">Checkpoint Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Phase</p>
                  <p className="font-medium mt-0.5">{milestone.phase_c || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Due Date</p>
                  <p className="font-medium mt-0.5">
                    {milestone.due_date_c
                      ? formatLocalDate(milestone.due_date_c, DATE_FORMATS.SHORT)
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Parent Roadmap</p>
                  {milestone.roadmap_c?.Id ? (
                    <Link
                      to={`/roadmaps/${milestone.roadmap_c.Id}`}
                      className="font-medium text-primary hover:underline mt-0.5 block"
                    >
                      {milestone.roadmap_c.Name}
                    </Link>
                  ) : (
                    <p className="font-medium mt-0.5">—</p>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Notes</p>
                <p className="leading-relaxed whitespace-pre-line">
                  {milestone.notes_c || 'No notes added.'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Linked Skill</p>
                {milestone.skill_c?.Id ? (
                  <>
                    <Link
                      to={`/skills/${milestone.skill_c.Id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {milestone.skill_c.Name}
                    </Link>
                    <p className="text-xs text-muted-foreground mt-1">
                      Marking this milestone Done raises that skill by 10 points and updates roadmap progress.
                    </p>
                  </>
                ) : (
                  <p className="text-muted-foreground">
                    No skill linked. Link one in Edit so completing this milestone improves your Skill Matrix.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <ConnectedActions
            title="Work On This Milestone"
            busy={busyAction}
            actions={[
              { key: 'coach', label: 'Plan With AI Coach', icon: 'MessageCircle', onClick: handleCoach },
              milestone.skill_c?.Id && { key: 'skill', label: 'View Skill', icon: 'Award', to: `/skills/${milestone.skill_c.Id}` },
              milestone.roadmap_c?.Id && { key: 'roadmap', label: 'View Roadmap', icon: 'Map', to: `/roadmaps/${milestone.roadmap_c.Id}` },
            ]}
          />
        </>
      )}
    </div>
  );
}
