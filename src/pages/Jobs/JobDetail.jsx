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
import { JOB_STATUS_STYLES } from '@/lib/careerConstants';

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
];

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);

  const { data: job, loading, error, run: refetchJob } = useFetch(async () => {
    const res = await sdk.table('jobs_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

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

      {loading && job === undefined ? (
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
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
