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
import ConnectedActions from '@/components/ConnectedActions';
import { COLLEGE_TYPE_STYLES } from '@/lib/careerConstants';
import {
  createMilestoneInActiveRoadmap,
  fetchPrimaryResume,
  startCoachSession,
} from '@/lib/careerFlow';

export const route = { path: '/colleges/:id', layout: 'owner', access: 'authenticated' };

const FIELDS = [
  'Id',
  'Name',
  'location_c',
  'state_c',
  'type_c',
  'nirf_rank_c',
  'rating_c',
  'courses_c',
  'website_c',
  'is_saved_c',
];

export default function CollegeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const [busyAction, setBusyAction] = useState(null);

  const { data: college, loading, error, run: refetchCollege } = useFetch(async () => {
    const res = await sdk.table('colleges_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  async function handleCoach() {
    if (!college) return;
    setBusyAction('coach');
    try {
      const resume = await fetchPrimaryResume();
      const role = resume?.target_role_c || 'Full-Stack AI Engineer';
      const chatId = await startCoachSession({
        title: `Program Fit: ${college.Name}`,
        targetRole: role,
        topic: 'Career Path',
        initialSummary: `Weighing ${college.Name} (NIRF #${college.nirf_rank_c ?? 'n/a'}, ${college.courses_c || 'programs not listed'}) against going straight into industry as a ${role}.`,
      });
      toast.success('Opened AI Coach session');
      navigate(`/coach/${chatId}`);
    } catch (err) {
      toast.error(err?.message || 'Could not open AI Coach');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleMilestone() {
    if (!college) return;
    setBusyAction('milestone');
    try {
      const site = college.website_c ? ` Apply via ${college.website_c}.` : '';
      const { milestoneId, roadmapName } = await createMilestoneInActiveRoadmap({
        title: `Prepare application: ${college.Name}`,
        phase: 'Higher Studies',
        priority: 'Medium',
        dueInDays: 14,
        notes: `Programs: ${college.courses_c || 'n/a'}.${site}`,
      });
      toast.success(`Added to ${roadmapName}`);
      navigate(`/milestones/${milestoneId}`);
    } catch (err) {
      toast.error(err?.message || 'Could not add milestone');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await sdk.table('colleges_c').remove(id);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('College removed');
      navigate('/colleges');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/colleges">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Colleges</span>
        </Link>
      </Button>

      {loading && college === undefined ? (
        <DetailSkeleton />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={refetchCollege}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !college ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">College not found</p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/colleges">Return to Colleges</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                  {college.Name}
                </h1>
                <Badge
                  variant="outline"
                  className={cn(COLLEGE_TYPE_STYLES[college.type_c])}
                >
                  {college.type_c}
                </Badge>
                {college.is_saved_c && (
                  <Badge className="bg-highlight text-highlight-foreground">
                    Shortlisted
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {college.location_c}
                {college.state_c ? `, ${college.state_c}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" asChild>
                <Link to={`/colleges/${college.Id}/edit`}>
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
                    <AlertDialogTitle>Delete {college.Name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This removes the institution from your directory.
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
              <CardTitle className="font-heading text-lg">Program Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">NIRF Rank</p>
                  <p className="font-heading text-xl font-bold mt-0.5">
                    #{college.nirf_rank_c ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Student Rating</p>
                  <p className="font-heading text-xl font-bold mt-0.5">
                    ★ {college.rating_c ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Website</p>
                  {college.website_c ? (
                    <a
                      href={college.website_c}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline font-medium mt-1 block truncate"
                    >
                      Visit site
                    </a>
                  ) : (
                    <p className="mt-0.5">—</p>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Key Programs</p>
                <p className="leading-relaxed">{college.courses_c || '—'}</p>
              </div>
            </CardContent>
          </Card>

          <ConnectedActions
            title="Plan Around This Program"
            description="Weigh higher studies against your job pipeline and track the application."
            busy={busyAction}
            actions={[
              { key: 'coach', label: 'Is It Worth It? Ask Coach', icon: 'MessageCircle', onClick: handleCoach },
              { key: 'milestone', label: 'Add Application Milestone', icon: 'CheckCircle2', variant: 'default', onClick: handleMilestone },
              { key: 'jobs', label: 'Compare With Job Pipeline', icon: 'Briefcase', to: '/jobs' },
            ]}
          />
        </>
      )}
    </div>
  );
}
