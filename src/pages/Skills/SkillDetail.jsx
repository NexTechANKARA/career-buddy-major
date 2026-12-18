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
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  SKILL_LEVEL_STYLES,
} from '@/lib/careerConstants';

export const route = { path: '/skills/:id', layout: 'owner', access: 'authenticated' };

const FIELDS = [
  'Id',
  'Name',
  'category_c',
  'level_c',
  'score_c',
  'target_score_c',
  'source_c',
  'notes_c',
];

export default function SkillDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    Name: '',
    category_c: 'Technical',
    level_c: 'Intermediate',
    score_c: '0',
    target_score_c: '85',
    notes_c: '',
  });

  const { data: skill, loading, error, run: refetchSkill } = useFetch(async () => {
    const res = await sdk.table('assessments_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  useEffect(() => {
    if (skill) {
      setForm({
        Name: skill.Name ?? '',
        category_c: skill.category_c ?? 'Technical',
        level_c: skill.level_c ?? 'Intermediate',
        score_c: String(skill.score_c ?? 0),
        target_score_c: String(skill.target_score_c ?? 85),
        notes_c: skill.notes_c ?? '',
      });
    }
  }, [skill]);

  async function handleUpdate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('assessments_c').update({
        Id: id,
        Name: form.Name.trim(),
        category_c: form.category_c,
        level_c: form.level_c,
        score_c: Math.min(100, Math.max(0, Number(form.score_c) || 0)),
        target_score_c: Math.min(100, Math.max(0, Number(form.target_score_c) || 85)),
        notes_c: form.notes_c.trim(),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Skill updated');
      setEditOpen(false);
      refetchSkill();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await sdk.table('assessments_c').remove(id);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Skill deleted');
      navigate('/skills');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/skills">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Skill Matrix</span>
        </Link>
      </Button>

      {loading && skill === undefined ? (
        <DetailSkeleton />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={refetchSkill}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !skill ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">Skill not found</p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/skills">Return to Skill Matrix</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                  {skill.Name}
                </h1>
                <Badge
                  variant="outline"
                  className={cn(SKILL_LEVEL_STYLES[skill.level_c])}
                >
                  {skill.level_c}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {skill.category_c} · Assessed via {skill.source_c}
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
                    <DialogTitle className="font-heading">Edit Skill</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleUpdate} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-sk-name">Skill Name *</Label>
                      <Input
                        id="edit-sk-name"
                        required
                        placeholder="e.g. System Design"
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
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-sk-score">Current Score</Label>
                        <Input
                          id="edit-sk-score"
                          type="number"
                          min={0}
                          max={100}
                          placeholder="75"
                          value={form.score_c}
                          onChange={(e) => setForm((p) => ({ ...p, score_c: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="edit-sk-target">Target Score</Label>
                        <Input
                          id="edit-sk-target"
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
                    <AlertDialogTitle>Delete {skill.Name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This removes this skill assessment from your readiness score.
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
              <CardTitle className="font-heading text-lg">Readiness Benchmark</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span>Current vs Target</span>
                <span className="font-heading text-xl font-bold text-primary">
                  {skill.score_c ?? 0}% / {skill.target_score_c ?? 85}%
                </span>
              </div>
              <Progress value={skill.score_c ?? 0} className="h-2.5" />
              <div className="pt-2">
                <p className="text-xs text-muted-foreground mb-1">Gap Notes</p>
                <p className="text-sm leading-relaxed whitespace-pre-line">
                  {skill.notes_c || 'No gap notes recorded yet.'}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
