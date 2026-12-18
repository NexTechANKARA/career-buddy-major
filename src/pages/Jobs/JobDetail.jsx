import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Progress } from '@/components/ui/progress';
import ConnectedActions from '@/components/ConnectedActions';
import { JOB_STATUS_STYLES } from '@/lib/careerConstants';
import {
  buildRoadmapFromGaps,
  computeJobFit,
  createTailoredResumeForJob,
  fetchPrimaryResume,
  fetchSkillMatrix,
  splitCsv,
  startCoachSession,
  syncSkillsToMatrix,
} from '@/lib/careerFlow';

export const route = { path: '/jobs/:id', layout: 'owner', access: 'authenticated' };

const FIELDS = [
  'Id',
  'Name',
  'company_c',
  'location_c',
  'work_mode_c',
  'salary_range_c',
  'match_score_c',
  'status_c',
  'apply_url_c',
  'notes_c',
  'required_skills_c',
  'resume_c',
];

function SkillGroup({ label, items }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="text-xs text-muted-foreground mb-1.5">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, i) => {
          const text = item.score != null ? `${item.name} ${item.score}/${item.target}` : item.name;
          return item.skillId ? (
            <Link key={`${item.name}-${i}`} to={`/skills/${item.skillId}`}>
              <Badge variant="secondary">{text}</Badge>
            </Link>
          ) : (
            <Badge key={`${item.name}-${i}`} variant="outline">
              {text}
            </Badge>
          );
        })}
      </div>
    </div>
  );
}

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [busyAction, setBusyAction] = useState(null);

  const { data, loading, error, run: refetchJob } = useFetch(async () => {
    const res = await sdk.table('jobs_c').select(FIELDS).get(id);
    const found = res.data;
    if (!found) return { job: null, fit: null, resume: null };
    const [matrix, resume] = await Promise.all([fetchSkillMatrix(), fetchPrimaryResume()]);
    return {
      job: found,
      fit: computeJobFit(found, matrix, splitCsv(resume?.skills_list_c)),
      resume,
    };
  }, [id]);

  const job = data?.job;
  const fit = data?.fit;
  const primaryResume = data?.resume;
  const gapNames = fit ? [...fit.weak.map((s) => s.name), ...fit.missing.map((s) => s.name)] : [];

  async function runAction(key, task) {
    setBusyAction(key);
    try {
      await task();
    } catch (err) {
      toast.error(err?.message || 'Something went wrong');
    } finally {
      setBusyAction(null);
    }
  }

  function handleSaveScore() {
    return runAction('score', async () => {
      const res = await sdk.table('jobs_c').update({ Id: job.Id, match_score_c: fit.score });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success(`Match score set to ${fit.score}%`);
      refetchJob();
    });
  }

  function handleAddGaps() {
    return runAction('gaps', async () => {
      const { added } = await syncSkillsToMatrix(gapNames.join(', '), 'Self', {
        asGap: true,
        note: `Required for ${job.Name} at ${job.company_c}.`,
      });
      toast.success(
        added > 0 ? `Added ${added} skill gap(s) to Skill Matrix` : 'All required skills are already tracked'
      );
      refetchJob();
    });
  }

  function handlePrepRoadmap() {
    return runAction('roadmap', async () => {
      const { roadmapId, milestoneCount } = await buildRoadmapFromGaps({
        title: `${job.company_c} Prep Plan: ${job.Name}`,
        goal: job.Name,
        gaps: gapNames,
        months: 2,
        skillSource: 'Self',
        skillNote: `Required for ${job.Name} at ${job.company_c}.`,
        notesFor: () => `Required for ${job.Name} at ${job.company_c}.`,
      });
      toast.success(`Created roadmap with ${milestoneCount} gap milestones`);
      navigate(`/roadmaps/${roadmapId}`);
    });
  }

  function handleTailorResume() {
    return runAction('resume', async () => {
      const resumeId = await createTailoredResumeForJob(job, fit, primaryResume);
      toast.success('Created a tailored resume draft and linked it to this job');
      navigate(`/resumes/${resumeId}`);
    });
  }

  function handleInterviewCoach() {
    return runAction('coach', async () => {
      const gapText = gapNames.length ? gapNames.join(', ') : 'none';
      const chatId = await startCoachSession({
        title: `Interview Prep: ${job.Name} at ${job.company_c}`,
        targetRole: job.Name,
        topic: 'Interview',
        initialSummary: `Preparing for ${job.Name} at ${job.company_c} (${fit ? fit.score : job.match_score_c ?? 0}% fit). Skills to strengthen: ${gapText}. Notes: ${job.notes_c || 'none'}`,
      });
      toast.success('Opened AI Coach session');
      navigate(`/coach/${chatId}`);
    });
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await sdk.table('jobs_c').remove(id);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Job deleted');
      navigate('/jobs');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/jobs">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Jobs</span>
        </Link>
      </Button>

      {loading && data === undefined ? (
        <DetailSkeleton />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={refetchJob}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !job ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">Job not found</p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/jobs">Return to Jobs</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                  {job.Name}
                </h1>
                <Badge
                  variant="outline"
                  className={cn(JOB_STATUS_STYLES[job.status_c])}
                >
                  {job.status_c}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {job.company_c} · {job.location_c || 'Location TBD'} ({job.work_mode_c})
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" asChild>
                <Link to={`/jobs/${job.Id}/edit`}>
                  <ApperIcon name="Pencil" size={15} />
                  <span>Edit</span>
                </Link>
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" disabled={deleting}>
                    <ApperIcon name="Trash2" size={15} />
                    <span>{deleting ? 'Deleting…' : 'Delete'}</span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete {job.Name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes this role from your job tracker.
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
              <CardTitle className="font-heading text-lg">Role Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Match Score</p>
                  <p className="font-heading text-xl font-bold text-highlight mt-0.5">
                    {job.match_score_c ?? 0}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Compensation</p>
                  <p className="font-medium mt-0.5">{job.salary_range_c || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Application Link</p>
                  {job.apply_url_c ? (
                    <a
                      href={job.apply_url_c}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline font-medium mt-0.5 block truncate"
                    >
                      Open application
                    </a>
                  ) : (
                    <p className="mt-0.5">—</p>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Role Notes</p>
                <p className="leading-relaxed whitespace-pre-line">
                  {job.notes_c || 'No notes recorded yet.'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Applied With Resume</p>
                {job.resume_c?.Id ? (
                  <Link
                    to={`/resumes/${job.resume_c.Id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {job.resume_c.Name}
                  </Link>
                ) : (
                  <p className="text-muted-foreground">
                    No resume linked yet. Use Tailor Resume below or pick one when editing this job.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">Skill Fit</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {!fit ? (
                <p className="text-muted-foreground">
                  No required skills listed yet.{' '}
                  <Link to={`/jobs/${job.Id}/edit`} className="text-primary hover:underline">
                    Add them
                  </Link>{' '}
                  to compare this role with your Skill Matrix and resume.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span>Live fit from your Skill Matrix and primary resume</span>
                    <span className="font-heading text-xl font-bold text-highlight">{fit.score}%</span>
                  </div>
                  <Progress value={fit.score} className="h-2.5" />
                  {(job.match_score_c ?? 0) !== fit.score && (
                    <p className="text-xs text-muted-foreground">
                      Saved match score is {job.match_score_c ?? 0}%.
                    </p>
                  )}
                  <SkillGroup label="Ready" items={fit.matched} />
                  <SkillGroup label="Below target" items={fit.weak} />
                  <SkillGroup label="Not tracked yet" items={fit.missing} />
                </>
              )}
            </CardContent>
          </Card>

          <ConnectedActions
            title="Prepare For This Role"
            description="Each action feeds another tool: Skill Matrix, Roadmaps, Resumes and the Coach."
            busy={busyAction}
            actions={[
              fit && { key: 'score', label: 'Save Fit as Match Score', icon: 'Gauge', onClick: handleSaveScore },
              gapNames.length > 0 && { key: 'gaps', label: 'Track Gaps in Skill Matrix', icon: 'Award', onClick: handleAddGaps },
              gapNames.length > 0 && { key: 'roadmap', label: 'Build Prep Roadmap', icon: 'Map', variant: 'default', onClick: handlePrepRoadmap },
              primaryResume && { key: 'resume', label: 'Tailor Resume', icon: 'FileText', onClick: handleTailorResume },
              { key: 'coach', label: 'Interview Prep With Coach', icon: 'MessageCircle', onClick: handleInterviewCoach },
            ]}
          />
        </>
      )}
    </div>
  );
}
