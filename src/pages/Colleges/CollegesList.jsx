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
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { COLLEGE_TYPES, COLLEGE_TYPE_STYLES } from '@/lib/careerConstants';

export const route = { path: '/colleges', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'GraduationCap',
  label: 'Colleges',
  section: 'Explore',
  profiles: null,
  order: 50,
  count: { table: 'colleges_c', where: null },
};

const { eq, contains, and, or } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'location_c',
  'state_c',
  'type_c',
  'nirf_rank_c',
  'rating_c',
  'courses_c',
  'is_saved_c',
];

export default function CollegesList() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter]);

  const { data, loading, error, run: refetchColleges } = useFetch(() => {
    const filters = [];
    if (typeFilter !== 'all') filters.push(eq('type_c', typeFilter));
    if (search.trim()) {
      filters.push(
        or(
          contains('Name', search.trim()),
          contains('location_c', search.trim())
        )
      );
    }

    let q = sdk.table('colleges_c').select(FIELDS);
    if (filters.length) q = q.where(and(...filters));

    return q
      .orderBy('nirf_rank_c')
      .page(page, 12)
      .fetch()
      .then((r) => {
        if (!r.success) throw new Error(r.message);
        return { rows: r.data ?? [], total: r.total ?? 0, hasMore: r.hasMore };
      });
  }, [search, typeFilter, page]);

  const rows = data?.rows ?? [];
  const firstLoad = loading && data === undefined;

  async function toggleSaved(e, college) {
    e.preventDefault();
    e.stopPropagation();
    setTogglingId(college.Id);
    try {
      const res = await sdk.table('colleges_c').update({
        Id: college.Id,
        is_saved_c: !college.is_saved_c,
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success(college.is_saved_c ? 'Removed from shortlist' : 'Shortlisted college');
      refetchColleges();
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Colleges Explorer</h1>
          <p className="text-sm text-muted-foreground">
            Compare top engineering &amp; AI programs and shortlist targets.
          </p>
        </div>
        <Button asChild>
          <Link to="/colleges/new">
            <ApperIcon name="Plus" size={16} />
            <span>Add College</span>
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
            placeholder="Search by college name or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {COLLEGE_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-center justify-between py-4">
            <span className="text-sm text-destructive">{error}</span>
            <Button size="sm" variant="outline" onClick={refetchColleges}>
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
            <ApperIcon name="GraduationCap" size={28} className="mx-auto text-muted-foreground" />
            <p className="font-medium">No colleges match your search</p>
            <Button asChild>
              <Link to="/colleges/new">Add College</Link>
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
          {rows.map((college) => (
            <Link key={college.Id} to={`/colleges/${college.Id}`} className="block">
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="pt-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-heading text-lg font-bold truncate">
                        {college.Name}
                      </h2>
                      <p className="text-xs text-muted-foreground truncate">
                        {college.location_c}
                        {college.state_c ? `, ${college.state_c}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={togglingId === college.Id}
                      onClick={(e) => toggleSaved(e, college)}
                      aria-label={college.is_saved_c ? 'Remove shortlist' : 'Shortlist college'}
                      className="shrink-0 rounded-lg p-1.5 hover:bg-accent"
                    >
                      <ApperIcon
                        name={college.is_saved_c ? 'BookmarkCheck' : 'Bookmark'}
                        size={18}
                        className={cn(
                          college.is_saved_c ? 'text-highlight' : 'text-muted-foreground'
                        )}
                      />
                    </button>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {college.courses_c || 'Engineering & Technology'}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
                    <Badge
                      variant="outline"
                      className={cn(COLLEGE_TYPE_STYLES[college.type_c])}
                    >
                      {college.type_c}
                    </Badge>
                    <span className="text-muted-foreground">
                      NIRF #{college.nirf_rank_c ?? '—'} · ★ {college.rating_c ?? '—'}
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
