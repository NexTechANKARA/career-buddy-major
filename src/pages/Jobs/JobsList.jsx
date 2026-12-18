import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
import { JOB_STATUSES, JOB_STATUS_STYLES } from '@/lib/careerConstants';
import { rescoreJobs } from '@/lib/careerFlow';

export const route = { path: '/jobs', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'Briefcase',
  label: 'Jobs',
  section: 'Explore',
  profiles: null,
  order: 55,
  count: { table: 'jobs_c', where: null },
};

const { eq, contains, and, or } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'company_c',
  'location_c',
  'work_mode_c',
  'salary_range_c',
  'match_score_c',
  'status_c',
];

export default function JobsList() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [rescoring, setRescoring] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const { data, loading, error, run: refetchJobs } = useFetch(() => {
    const filters = [];
    if (statusFilter !== 'all') filters.push(eq('status_c', statusFilter));
    if (search.trim()) {
      filters.push(
        or(
          contains('Name', search.trim()),
          contains('company_c', search.trim())
        )
      );
    }

    let q = sdk.table('jobs_c').select(FIELDS);
    if (filters.length) q = q.where(and(...filters));

    return q
      .orderByDesc('match_score_c')
      .page(page, 12)
      .fetch()
      .then((r) => {
        if (!r.success) throw new Error(r.message);
        return { rows: r.data ?? [], total: r.total ?? 0, hasMore: r.hasMore };
      });
  }, [search, statusFilter, page]);

  const rows = data?.rows ?? [];
  const firstLoad = loading && data === undefined;

  async function handleRescore() {
    setRescoring(true);
    try {
      const { updated, scored } = await rescoreJobs();
      if (scored === 0) {
        toast.info('Add required skills to your jobs so they can be scored');
      } else if (updated > 0) {
        toast.success(`Updated ${updated} match score(s) from your Skill Matrix`);
      } else {
        toast.info('Match scores already reflect your Skill Matrix');
      }
      refetchJobs();
    } catch (err) {
      toast.error(err?.message || 'Could not rescore jobs');
    } finally {
      setRescoring(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Jobs Pipeline</h1>
          <p className="text-sm text-muted-foreground">
            Track role matches, saved openings, and interview stages.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleRescore} disabled={rescoring}>
            <ApperIcon
              name={rescoring ? 'LoaderCircle' : 'Gauge'}
              size={16}
              className={rescoring ? 'animate-spin' : ''}
            />
            <span>{rescoring ? 'Rescoring…' : 'Rescore From Skills'}</span>
          </Button>
          <Button asChild>
            <Link to="/jobs/new">
              <ApperIcon name="Plus" size={16} />
              <span>Add Job</span>
            </Link>
          </Button>
        </div>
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
            placeholder="Search by job title or company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All stages" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {JOB_STATUSES.map((s) => (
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
            <Button size="sm" variant="outline" onClick={refetchJobs}>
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
            <ApperIcon name="Briefcase" size={28} className="mx-auto text-muted-foreground" />
            <p className="font-medium">No jobs match your filters</p>
            <Button asChild>
              <Link to="/jobs/new">Add Job</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div
          aria-busy={loading}
          className={cn(
            'grid gap-4 md:grid-cols-2 transition-opacity',
            loading && 'pointer-events-none opacity-60'
          )}
        >
          {rows.map((job) => (
            <Link key={job.Id} to={`/jobs/${job.Id}`} className="block">
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="pt-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-heading text-lg font-bold truncate">
                        {job.Name}
                      </h2>
                      <p className="text-xs text-muted-foreground truncate">
                        {job.company_c} · {job.location_c || 'Location TBD'} ({job.work_mode_c})
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn('shrink-0', JOB_STATUS_STYLES[job.status_c])}
                    >
                      {job.status_c}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
                    <span className="font-medium text-foreground">
                      {job.salary_range_c || 'Compensation unlisted'}
                    </span>
                    <span className="font-semibold text-highlight">
                      {job.match_score_c ?? 0}% match
                    </span>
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
