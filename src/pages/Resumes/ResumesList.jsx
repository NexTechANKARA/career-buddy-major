import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { formatLocalDate, DATE_FORMATS } from '@/utils/date';
import { cn } from '@/lib/utils';
import { RESUME_STATUSES, RESUME_STATUS_STYLES } from '@/lib/careerConstants';

export const route = { path: '/resumes', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'FileText',
  label: 'Resumes',
  section: 'Career Assets',
  profiles: null,
  order: 20,
  count: { table: 'resumes_c', where: null },
};

const { eq, contains, and, or } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'target_role_c',
  'full_name_c',
  'skills_list_c',
  'status_c',
  'is_active_c',
  'ModifiedOn',
];

export default function ResumesList() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const { data, loading, error, run: refetchResumes } = useFetch(() => {
    const filters = [];
    if (statusFilter !== 'all') filters.push(eq('status_c', statusFilter));
    if (search.trim()) {
      filters.push(
        or(
          contains('Name', search.trim()),
          contains('target_role_c', search.trim())
        )
      );
    }

    let q = sdk.table('resumes_c').select(FIELDS);
    if (filters.length) q = q.where(and(...filters));

    return q
      .orderByDesc('ModifiedOn')
      .page(page, 12)
      .fetch()
      .then((r) => {
        if (!r.success) throw new Error(r.message);
        return { rows: r.data ?? [], total: r.total ?? 0, hasMore: r.hasMore };
      });
  }, [search, statusFilter, page]);

  const rows = data?.rows ?? [];
  const firstLoad = loading && data === undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Resumes</h1>
          <p className="text-sm text-muted-foreground">
            Manage role-tailored resume versions and verified skill sets.
          </p>
        </div>
        <Button asChild>
          <Link to="/resumes/new">
            <ApperIcon name="Plus" size={16} />
            <span>New Resume</span>
          </Link>
        </Button>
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
            placeholder="Search by resume title or target role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {RESUME_STATUSES.map((s) => (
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
            <Button size="sm" variant="outline" onClick={refetchResumes}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {firstLoad ? (
        <ListSkeleton rows={5} />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <ApperIcon name="FileText" size={28} className="mx-auto text-muted-foreground" />
            <p className="font-medium">No resumes match your filters</p>
            <p className="text-sm text-muted-foreground">
              Create your first tailored resume to anchor your skill gap analysis.
            </p>
            <Button asChild>
              <Link to="/resumes/new">Create Resume</Link>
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
          {rows.map((resume) => (
            <Link key={resume.Id} to={`/resumes/${resume.Id}`} className="block">
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="pt-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="font-heading text-lg font-bold truncate">
                          {resume.Name}
                        </h2>
                        {resume.is_active_c && (
                          <Badge className="bg-highlight text-highlight-foreground text-[10px]">
                            Primary
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        Target: {resume.target_role_c}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn('shrink-0', RESUME_STATUS_STYLES[resume.status_c])}
                    >
                      {resume.status_c}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2">
                    Skills: {resume.skills_list_c || 'Not specified'}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
                    <span>{resume.full_name_c}</span>
                    <span>
                      Updated{' '}
                      {resume.ModifiedOn
                        ? formatLocalDate(resume.ModifiedOn, DATE_FORMATS.SHORT)
                        : '—'}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {(page > 1 || data?.hasMore) && (
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">Page {page}</span>
          <Button
            variant="outline"
            size="sm"
            disabled={!data?.hasMore}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
