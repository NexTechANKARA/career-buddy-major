import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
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
import { QUIZ_KINDS, QUIZ_KIND_STYLES } from '@/lib/careerConstants';

export const route = { path: '/quiz', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'Sparkles',
  label: 'Personal Quiz',
  section: 'Career Assets',
  profiles: null,
  order: 15,
  count: { table: 'quizzes_c', where: null },
};

const { eq, contains, and } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'kind_c',
  'score_c',
  'work_style_c',
  'matched_skills_c',
  'missing_skills_c',
  'completed_at_c',
];

export default function QuizList() {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [search, kindFilter]);

  const { data, loading, error, run: refetchQuizzes } = useFetch(() => {
    const filters = [];
    if (kindFilter !== 'all') filters.push(eq('kind_c', kindFilter));
    if (search.trim()) filters.push(contains('Name', search.trim()));

    let q = sdk.table('quizzes_c').select(FIELDS);
    if (filters.length) q = q.where(and(...filters));

    return q
      .orderByDesc('completed_at_c')
      .page(page, 12)
      .fetch()
      .then((r) => {
        if (!r.success) throw new Error(r.message);
        return { rows: r.data ?? [], total: r.total ?? 0, hasMore: r.hasMore };
      });
  }, [search, kindFilter, page]);

  const rows = data?.rows ?? [];
  const firstLoad = loading && data === undefined;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-highlight/30 bg-card p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-highlight/15 px-2.5 py-0.5 text-xs font-semibold text-highlight">
            <ApperIcon name="Sparkles" size={13} />
            <span>Resume-Aware Adaptive Quiz</span>
          </div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">
            Personal Career Quiz
          </h1>
          <p className="text-sm text-muted-foreground">
            Answer 8 targeted questions tailored to your active resume to uncover your best-fit career path, strengths, and skill gaps.
          </p>
        </div>

        <Button size="lg" asChild className="shrink-0">
          <Link to="/quiz/take">
            <ApperIcon name="Play" size={16} />
            <span>Start Personal Quiz</span>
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
            placeholder="Search quiz results by career path..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={kindFilter} onValueChange={setKindFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All quiz types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {QUIZ_KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                {k}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-center justify-between py-4">
            <span className="text-sm text-destructive">{error}</span>
            <Button size="sm" variant="outline" onClick={refetchQuizzes}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {firstLoad ? (
        <ListSkeleton rows={4} />
      ) : rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <ApperIcon name="Sparkles" size={28} className="mx-auto text-muted-foreground" />
            <p className="font-medium">No quiz results yet</p>
            <p className="text-sm text-muted-foreground">
              Take the 2-minute Personal Career Quiz to generate your compatibility report.
            </p>
            <Button asChild>
              <Link to="/quiz/take">Start Personal Quiz</Link>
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
          {rows.map((quiz) => (
            <Link key={quiz.Id} to={`/quiz/${quiz.Id}`} className="block">
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="pt-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-heading text-lg font-bold truncate">
                        {quiz.Name}
                      </h2>
                      <p className="text-xs text-muted-foreground truncate">
                        {quiz.work_style_c || 'Personalized profile'}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn('shrink-0', QUIZ_KIND_STYLES[quiz.kind_c])}
                    >
                      {quiz.kind_c}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Compatibility</span>
                      <span className="font-semibold text-primary">
                        {quiz.score_c ?? 0}%
                      </span>
                    </div>
                    <Progress value={quiz.score_c ?? 0} className="h-2" />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
                    <span className="truncate">
                      Gaps: {quiz.missing_skills_c || 'None'}
                    </span>
                    <span className="shrink-0 ml-2">
                      {quiz.completed_at_c
                        ? formatLocalDate(quiz.completed_at_c, DATE_FORMATS.SHORT)
                        : '—'}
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
