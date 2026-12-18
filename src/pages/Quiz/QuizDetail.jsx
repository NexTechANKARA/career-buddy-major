import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { DetailSkeleton } from '@/components/PageSkeleton';
import { formatLocalDate, DATE_FORMATS } from '@/utils/date';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { QUIZ_KIND_STYLES } from '@/lib/careerConstants';
import { useAuth } from '@/layouts/RootLayout';
import {
  createResumeFromQuiz,
  createRoadmapFromQuiz,
  startCoachSession,
  syncSkillsToMatrix,
} from '@/lib/careerFlow';

export const route = { path: '/quiz/:id', layout: 'owner', access: 'authenticated' };

const FIELDS = [
  'Id',
  'Name',
  'kind_c',
  'score_c',
  'work_style_c',
  'matched_skills_c',
  'missing_skills_c',
  'interests_c',
  'explanation_c',
  'completed_at_c',
];

export default function QuizDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busyAction, setBusyAction] = useState(null);
  const [form, setForm] = useState({
    Name: '',
    work_style_c: '',
    explanation_c: '',
  });

  const { data: quiz, loading, error, run: refetchQuiz } = useFetch(async () => {
    const res = await sdk.table('quizzes_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  useEffect(() => {
    if (quiz) {
      setForm({
        Name: quiz.Name ?? '',
        work_style_c: quiz.work_style_c ?? '',
        explanation_c: quiz.explanation_c ?? '',
      });
    }
  }, [quiz]);

  async function handleUpdate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('quizzes_c').update({
        Id: id,
        Name: form.Name.trim(),
        work_style_c: form.work_style_c.trim(),
        explanation_c: form.explanation_c.trim(),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Quiz result updated');
      setEditOpen(false);
      refetchQuiz();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await sdk.table('quizzes_c').remove(id);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Quiz result deleted');
      navigate('/quiz');
    } finally {
      setDeleting(false);
    }
  }

  async function handleBuildRoadmap() {
    if (!quiz) return;
    setBusyAction('roadmap');
    try {
      const { roadmapId, milestoneCount } = await createRoadmapFromQuiz(quiz);
      toast.success(`Created roadmap with ${milestoneCount} gap milestones`);
      navigate(`/roadmaps/${roadmapId}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to build roadmap');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSyncGaps() {
    if (!quiz) return;
    setBusyAction('skills');
    try {
      const { added, skipped } = await syncSkillsToMatrix(quiz.missing_skills_c, 'Quiz');
      if (added > 0) {
        toast.success(`Added ${added} skill gap(s) to Skill Matrix`);
      } else {
        toast.info(`All ${skipped} skill(s) already tracked in Skill Matrix`);
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to sync skills');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResumeDraft() {
    if (!quiz) return;
    setBusyAction('resume');
    try {
      const resumeId = await createResumeFromQuiz(quiz, {
        fullName: user?.Name,
        email: user?.Email,
      });
      toast.success('Created a resume draft for this career path');
      navigate(`/resumes/${resumeId}`);
    } catch (err) {
      toast.error(err?.message || 'Could not create resume draft');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAskCoach() {
    if (!quiz) return;
    setBusyAction('coach');
    try {
      const chatId = await startCoachSession({
        title: `Career Plan: ${quiz.Name}`,
        targetRole: quiz.Name,
        topic: 'Career Path',
        initialSummary: `Quiz match ${quiz.score_c ?? 0}% for ${quiz.Name}. Strengths: ${quiz.matched_skills_c || 'none'}. Gaps to close: ${quiz.missing_skills_c || 'none'}.`,
      });
      toast.success('Opened AI Coach session');
      navigate(`/coach/${chatId}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to start AI Coach session');
    } finally {
      setBusyAction(null);
    }
  }

  const matched = (quiz?.matched_skills_c || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const missing = (quiz?.missing_skills_c || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const interests = (quiz?.interests_c || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/quiz">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Personal Quiz</span>
        </Link>
      </Button>

      {loading && quiz === undefined ? (
        <DetailSkeleton />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={refetchQuiz}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !quiz ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">Quiz result not found</p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/quiz">Return to Personal Quiz</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                  {quiz.Name}
                </h1>
                <Badge
                  variant="outline"
                  className={cn(QUIZ_KIND_STYLES[quiz.kind_c])}
                >
                  {quiz.kind_c}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {quiz.work_style_c || 'Personalized assessment'} ·{' '}
                {quiz.completed_at_c
                  ? formatLocalDate(quiz.completed_at_c, DATE_FORMATS.SHORT)
                  : '—'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" asChild>
                <Link to="/quiz/take">
                  <ApperIcon name="RotateCcw" size={15} />
                  <span>Retake</span>
                </Link>
              </Button>
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <ApperIcon name="Pencil" size={15} />
                    <span>Edit</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="font-heading">Edit Quiz Result</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleUpdate} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-qz-name">Recommended Career Path *</Label>
                      <Input
                        id="edit-qz-name"
                        required
                        placeholder="e.g. Full-Stack AI Engineer"
                        value={form.Name}
                        onChange={(e) => setForm((p) => ({ ...p, Name: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-qz-style">Work Style</Label>
                      <Input
                        id="edit-qz-style"
                        placeholder="e.g. Fast-paced builder"
                        value={form.work_style_c}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, work_style_c: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-qz-notes">Match Reasoning</Label>
                      <Textarea
                        id="edit-qz-notes"
                        rows={3}
                        placeholder="Summary of why this career path fits..."
                        value={form.explanation_c}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, explanation_c: e.target.value }))
                        }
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
                    <AlertDialogTitle>Delete {quiz.Name} result?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes this quiz result from your history.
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

          <Card className="border-highlight/40">
            <CardContent className="pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Compatibility Score</span>
                <span className="font-heading text-3xl font-bold text-highlight">
                  {quiz.score_c ?? 0}%
                </span>
              </div>
              <Progress value={quiz.score_c ?? 0} className="h-2.5" />
              <p className="text-sm leading-relaxed pt-1">
                {quiz.explanation_c || 'No reasoning summary recorded.'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-base">Next Steps From This Match</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2.5">
              <Button
                onClick={handleBuildRoadmap}
                disabled={busyAction !== null}
              >
                <ApperIcon
                  name={busyAction === 'roadmap' ? 'LoaderCircle' : 'Map'}
                  size={15}
                  className={busyAction === 'roadmap' ? 'animate-spin' : ''}
                />
                <span>
                  {busyAction === 'roadmap' ? 'Building…' : 'Build Roadmap & Milestones'}
                </span>
              </Button>
              <Button
                variant="outline"
                onClick={handleSyncGaps}
                disabled={busyAction !== null}
              >
                <ApperIcon
                  name={busyAction === 'skills' ? 'LoaderCircle' : 'Award'}
                  size={15}
                  className={busyAction === 'skills' ? 'animate-spin' : ''}
                />
                <span>Sync Gaps to Skill Matrix</span>
              </Button>
              <Button
                variant="outline"
                onClick={handleAskCoach}
                disabled={busyAction !== null}
              >
                <ApperIcon
                  name={busyAction === 'coach' ? 'LoaderCircle' : 'MessageCircle'}
                  size={15}
                  className={busyAction === 'coach' ? 'animate-spin' : ''}
                />
                <span>Discuss with AI Coach</span>
              </Button>
              <Button variant="outline" asChild>
                <Link to={`/jobs?q=${encodeURIComponent(quiz.Name)}`}>
                  <ApperIcon name="Briefcase" size={15} />
                  <span>Find Matching Jobs</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                onClick={handleResumeDraft}
                disabled={busyAction !== null}
              >
                <ApperIcon
                  name={busyAction === 'resume' ? 'LoaderCircle' : 'FileText'}
                  size={15}
                  className={busyAction === 'resume' ? 'animate-spin' : ''}
                />
                <span>Create Resume Draft</span>
              </Button>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-heading text-base flex items-center gap-2">
                  <ApperIcon name="CheckCircle2" size={16} className="text-success" />
                  <span>Strengths Matched</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {matched.length ? (
                  matched.map((item, i) => (
                    <Badge key={`${item}-${i}`} variant="secondary">
                      {item}
                    </Badge>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">None listed</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-heading text-base flex items-center gap-2">
                  <ApperIcon name="AlertCircle" size={16} className="text-warning" />
                  <span>Skill Gaps to Close</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {missing.length ? (
                  missing.map((item, i) => (
                    <Badge key={`${item}-${i}`} variant="outline">
                      {item}
                    </Badge>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">No major gaps</p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-base">Top Career Interests</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {interests.length ? (
                interests.map((item, i) => (
                  <Badge key={`${item}-${i}`} variant="outline">
                    {item}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">None listed</p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
