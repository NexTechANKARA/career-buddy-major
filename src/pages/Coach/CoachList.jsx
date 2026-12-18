import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ListSkeleton } from '@/components/PageSkeleton';
import { formatRelativeTime } from '@/utils/date';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  CHAT_TOPICS,
  CHAT_STATUSES,
  CHAT_STATUS_STYLES,
} from '@/lib/careerConstants';

export const route = { path: '/coach', layout: 'owner', access: 'authenticated' };
export const nav = {
  icon: 'MessageCircle',
  label: 'AI Coach',
  section: 'Planning',
  profiles: null,
  order: 45,
  count: { table: 'chats_c', where: null },
};

const { eq, contains, and, or } = window.ApperSDK.CoreSDK;

const FIELDS = [
  'Id',
  'Name',
  'target_role_c',
  'topic_c',
  'message_count_c',
  'last_message_c',
  'status_c',
  'session_date_c',
];

const EMPTY_FORM = {
  Name: '',
  target_role_c: '',
  topic_c: 'Career Path',
  last_message_c: '',
  status_c: 'Active',
};

export default function CoachList() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    setPage(1);
  }, [search, topicFilter]);

  const { data, loading, error, run: refetchChats } = useFetch(() => {
    const filters = [];
    if (topicFilter !== 'all') filters.push(eq('topic_c', topicFilter));
    if (search.trim()) {
      filters.push(
        or(
          contains('Name', search.trim()),
          contains('target_role_c', search.trim())
        )
      );
    }

    let q = sdk.table('chats_c').select(FIELDS);
    if (filters.length) q = q.where(and(...filters));

    return q
      .orderByDesc('session_date_c')
      .page(page, 12)
      .fetch()
      .then((r) => {
        if (!r.success) throw new Error(r.message);
        return { rows: r.data ?? [], total: r.total ?? 0, hasMore: r.hasMore };
      });
  }, [search, topicFilter, page]);

  const rows = data?.rows ?? [];
  const firstLoad = loading && data === undefined;

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('chats_c').create({
        Name: form.Name.trim(),
        target_role_c: form.target_role_c.trim(),
        topic_c: form.topic_c,
        message_count_c: 1,
        last_message_c:
          form.last_message_c.trim() ||
          `Started ${form.topic_c} coaching session for ${form.target_role_c.trim()}.`,
        status_c: form.status_c,
        session_date_c: new Date().toISOString(),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Coaching session started');
      setOpen(false);
      setForm(EMPTY_FORM);
      refetchChats();
      navigate(`/coach/${res.data[0].Id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">AI Career Coach</h1>
          <p className="text-sm text-muted-foreground">
            Role-aware coaching threads for resume reviews, interviews, and career pivots.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <ApperIcon name="Plus" size={16} />
              <span>New Session</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-heading">Start Coaching Session</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ch-name">Session Title *</Label>
                <Input
                  id="ch-name"
                  required
                  placeholder="e.g. Mock Interview Prep for Backend Role"
                  value={form.Name}
                  onChange={(e) => setForm((p) => ({ ...p, Name: e.target.value }))}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ch-role">Target Role *</Label>
                  <Input
                    id="ch-role"
                    required
                    placeholder="e.g. Backend Software Engineer"
                    value={form.target_role_c}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, target_role_c: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Topic</Label>
                  <Select
                    value={form.topic_c}
                    onValueChange={(v) => setForm((p) => ({ ...p, topic_c: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CHAT_TOPICS.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ch-prompt">Initial Question or Goal</Label>
                <Textarea
                  id="ch-prompt"
                  rows={3}
                  placeholder="What would you like Sensei to help you with?"
                  value={form.last_message_c}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, last_message_c: e.target.value }))
                  }
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <ApperIcon name="LoaderCircle" size={16} className="animate-spin" />
                      <span>Starting…</span>
                    </>
                  ) : (
                    'Start Session'
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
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
            placeholder="Search coaching sessions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={topicFilter} onValueChange={setTopicFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All topics" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Topics</SelectItem>
            {CHAT_TOPICS.map((t) => (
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
            <Button size="sm" variant="outline" onClick={refetchChats}>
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
            <ApperIcon name="MessageCircle" size={28} className="mx-auto text-muted-foreground" />
            <p className="font-medium">No coaching sessions yet</p>
            <Button onClick={() => setOpen(true)}>Start Session</Button>
          </CardContent>
        </Card>
      ) : (
        <div
          aria-busy={loading}
          className={cn(
            'space-y-3 transition-opacity',
            loading && 'pointer-events-none opacity-60'
          )}
        >
          {rows.map((chat) => (
            <Link key={chat.Id} to={`/coach/${chat.Id}`} className="block">
              <Card className="transition-colors hover:bg-accent/50">
                <CardContent className="pt-4 pb-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-heading text-base font-bold truncate">
                        {chat.Name}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {chat.target_role_c} · {chat.topic_c} · {chat.message_count_c ?? 0} messages
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn('shrink-0', CHAT_STATUS_STYLES[chat.status_c])}
                    >
                      {chat.status_c}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {chat.last_message_c}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {chat.session_date_c ? formatRelativeTime(chat.session_date_c) : '—'}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
