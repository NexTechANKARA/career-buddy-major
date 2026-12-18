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
import { formatLocalDate, DATE_FORMATS } from '@/utils/date';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { JOB_STATUS_STYLES, RESUME_STATUS_STYLES } from '@/lib/careerConstants';
import { rescoreJobs, startCoachSession, syncSkillsToMatrix } from '@/lib/careerFlow';

export const route = { path: '/resumes/:id', layout: 'owner', access: 'authenticated' };

const { eq } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'target_role_c',
  'full_name_c',
  'contact_email_c',
  'contact_phone_c',
  'summary_c',
  'skills_list_c',
  'experience_c',
  'status_c',
  'is_active_c',
  'CreatedOn',
  'ModifiedOn',
];

export default function ResumeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [busyAction, setBusyAction] = useState(null);

  const { data: resume, loading, error, run: refetchResume } = useFetch(async () => {
    const res = await sdk.table('resumes_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  const { data: linkedJobs, error: linkedJobsError } = useFetch(async () => {
    const res = await sdk
      .table('jobs_c')
      .select(['Id', 'Name', 'company_c', 'status_c', 'match_score_c'])
      .where(eq('resume_c', id))
      .fetch();
    if (!res.success) throw new Error(res.message);
    return res.data ?? [];
  }, [id]);
  const jobsUsing = linkedJobs ?? [];

  async function handleRescoreJobs() {
    setBusyAction('rescore');
    try {
      const { updated, scored } = await rescoreJobs();
      if (scored === 0) {
        toast.info('Add required skills to your jobs so they can be scored');
      } else if (updated > 0) {
        toast.success(`Updated ${updated} job match score(s) from your skills and resume`);
      } else {
        toast.info('Job match scores are already up to date');
      }
    } catch (err) {
      toast.error(err?.message || 'Could not rescore jobs');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await sdk.table('resumes_c').remove(id);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Resume deleted');
      navigate('/resumes');
    } finally {
      setDeleting(false);
    }
  }

  async function handleSyncSkills() {
    if (!resume) return;
    setBusyAction('skills');
    try {
      const { added, skipped } = await syncSkillsToMatrix(resume.skills_list_c, 'Resume');
      if (added > 0) {
        toast.success(`Imported ${added} skill(s) into Skill Matrix`);
      } else {
        toast.info(`All ${skipped} skill(s) already in Skill Matrix`);
      }
    } catch (err) {
      toast.error(err?.message || 'Could not sync skills');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCoachReview() {
    if (!resume) return;
    setBusyAction('coach');
    try {
      const chatId = await startCoachSession({
        title: `Resume Review: ${resume.Name}`,
        targetRole: resume.target_role_c,
        topic: 'Resume',
        initialSummary: `Reviewing "${resume.Name}" for ${resume.target_role_c}. Verified skills: ${resume.skills_list_c || 'none'}. Summary: ${resume.summary_c || 'n/a'}`,
      });
      toast.success('Started Resume Review with AI Coach');
      navigate(`/coach/${chatId}`);
    } catch (err) {
      toast.error(err?.message || 'Could not open AI Coach');
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/resumes">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Resumes</span>
        </Link>
      </Button>

      {loading && resume === undefined ? (
        <DetailSkeleton />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={refetchResume}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !resume ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">Resume not found</p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/resumes">Return to Resumes</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                  {resume.Name}
                </h1>
                <Badge
                  variant="outline"
                  className={cn(RESUME_STATUS_STYLES[resume.status_c])}
                >
                  {resume.status_c}
                </Badge>
                {resume.is_active_c && (
                  <Badge className="bg-highlight text-highlight-foreground">
                    Primary Resume
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Target Role: {resume.target_role_c}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" asChild>
                <Link to={`/resumes/${resume.Id}/edit`}>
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
                    <AlertDialogTitle>Delete {resume.Name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes this resume version and cannot be undone.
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
              <CardTitle className="font-heading text-base">Use This Resume Across Tools</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2.5">
              <Button
                variant="outline"
                onClick={handleSyncSkills}
                disabled={busyAction !== null}
              >
                <ApperIcon
                  name={busyAction === 'skills' ? 'LoaderCircle' : 'Award'}
                  size={15}
                  className={busyAction === 'skills' ? 'animate-spin' : ''}
                />
                <span>Sync Skills to Matrix</span>
              </Button>
              <Button
                variant="outline"
                onClick={handleCoachReview}
                disabled={busyAction !== null}
              >
                <ApperIcon
                  name={busyAction === 'coach' ? 'LoaderCircle' : 'MessageCircle'}
                  size={15}
                  className={busyAction === 'coach' ? 'animate-spin' : ''}
                />
                <span>Coach Review</span>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/quiz/take">
                  <ApperIcon name="Sparkles" size={15} />
                  <span>Take Personalized Quiz</span>
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to={`/jobs?q=${encodeURIComponent(resume.target_role_c || '')}`}>
                  <ApperIcon name="Briefcase" size={15} />
                  <span>Matching Jobs</span>
                </Link>
              </Button>
              <Button
                variant="outline"
                onClick={handleRescoreJobs}
                disabled={busyAction !== null}
              >
                <ApperIcon
                  name={busyAction === 'rescore' ? 'LoaderCircle' : 'Gauge'}
                  size={15}
                  className={busyAction === 'rescore' ? 'animate-spin' : ''}
                />
                <span>Rescore Job Matches</span>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">Candidate Information</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Candidate Name</p>
                <p className="font-medium mt-0.5">{resume.full_name_c || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Email</p>
                <p className="font-medium mt-0.5">{resume.contact_email_c || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Phone</p>
                <p className="font-medium mt-0.5">{resume.contact_phone_c || '—'}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">Summary &amp; Skills</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Professional Summary</p>
                <p className="leading-relaxed whitespace-pre-line">
                  {resume.summary_c || 'No summary provided.'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-2">Verified Skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {(resume.skills_list_c || '')
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((skill, i) => (
                      <Badge key={`${skill}-${i}`} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Experience &amp; Projects</p>
                <p className="leading-relaxed whitespace-pre-line">
                  {resume.experience_c || 'No experience entries added.'}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg">
                Jobs Using This Resume ({jobsUsing.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {linkedJobsError ? (
                <p className="text-sm text-destructive">{linkedJobsError}</p>
              ) : jobsUsing.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No tracked job is linked to this resume yet. Open a job and use Tailor Resume, or pick this resume when editing it.
                </p>
              ) : (
                jobsUsing.map((j) => (
                  <Link
                    key={j.Id}
                    to={`/jobs/${j.Id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 hover:bg-accent transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{j.Name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {j.company_c} · {j.match_score_c ?? 0}% match
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn('shrink-0', JOB_STATUS_STYLES[j.status_c])}
                    >
                      {j.status_c}
                    </Badge>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground">
            Created {resume.CreatedOn ? formatLocalDate(resume.CreatedOn, DATE_FORMATS.SHORT) : '—'}
            {' · '}
            Last updated {resume.ModifiedOn ? formatLocalDate(resume.ModifiedOn, DATE_FORMATS.SHORT) : '—'}
          </p>
        </>
      )}
    </div>
  );
}
