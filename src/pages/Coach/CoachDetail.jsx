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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DetailSkeleton } from '@/components/PageSkeleton';
import ConnectedActions from '@/components/ConnectedActions';
import { createMilestoneInActiveRoadmap, getCoachContext } from '@/lib/careerFlow';
import { formatRelativeTime } from '@/utils/date';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  CHAT_TOPICS,
  CHAT_STATUSES,
  CHAT_STATUS_STYLES,
} from '@/lib/careerConstants';

export const route = { path: '/coach/:id', layout: 'owner', access: 'authenticated' };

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

const TOPIC_LINKS = {
  Skills: { label: 'Open Skill Matrix', icon: 'Award', to: '/skills' },
  Resume: { label: 'Open Resumes', icon: 'FileText', to: '/resumes' },
  Interview: { label: 'Open Jobs Pipeline', icon: 'Briefcase', to: '/jobs' },
  'Career Path': { label: 'Take Personal Quiz', icon: 'Sparkles', to: '/quiz' },
};

// The reply is grounded in what the rest of the app knows: skill gaps, live jobs and the next milestone.
function buildCoachReply(question, chat, ctx) {
  const parts = [
    `For ${chat.target_role_c} (${chat.topic_c}): on "${question.trim()}", pair a measurable project outcome with concrete architecture trade-offs.`,
  ];
  const gaps = ctx?.gaps ?? [];
  if (gaps.length) {
    const list = gaps
      .map((g) => `${g.Name} (${g.score_c ?? 0}/${g.target_score_c ?? 85})`)
      .join(', ');
    parts.push(`Your biggest skill gaps right now: ${list}.`);
  }
  if (ctx?.job) {
    const label = ctx.job.status_c === 'Interviewing' ? 'live interview' : 'top job match';
    parts.push(
      `Your ${label} is ${ctx.job.Name} at ${ctx.job.company_c} (${ctx.job.match_score_c ?? 0}% match).`
    );
  }
  if (ctx?.milestone) {
    const due = ctx.milestone.due_date_c ? ` due ${ctx.milestone.due_date_c}` : '';
    parts.push(`Next checkpoint: "${ctx.milestone.Name}"${due}.`);
  }
  parts.push('Use Save Advice as Milestone below to turn this into a tracked task.');
  return parts.join(' ');
}

export default function CoachDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sending, setSending] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [busyAction, setBusyAction] = useState(null);
  const [messages, setMessages] = useState([]);
  const [form, setForm] = useState({
    Name: '',
    target_role_c: '',
    topic_c: 'Career Path',
    status_c: 'Active',
  });

  const { data: chat, loading, error, run: refetchChat } = useFetch(async () => {
    const res = await sdk.table('chats_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  const { data: ctx } = useFetch(() => getCoachContext(), []);

  useEffect(() => {
    if (chat) {
      setForm({
        Name: chat.Name ?? '',
        target_role_c: chat.target_role_c ?? '',
        topic_c: chat.topic_c ?? 'Career Path',
        status_c: chat.status_c ?? 'Active',
      });
      if (messages.length === 0 && chat.last_message_c) {
        setMessages([
          {
            role: 'coach',
            text: chat.last_message_c,
            time: chat.session_date_c,
          },
        ]);
      }
    }
  }, [chat]);

  async function handleSendMessage(e) {
    e.preventDefault();
    if (!prompt.trim() || !chat) return;
    const userText = prompt.trim();
    const coachText = buildCoachReply(userText, chat, ctx);
    const now = new Date().toISOString();

    setSending(true);
    try {
      const res = await sdk.table('chats_c').update({
        Id: id,
        message_count_c: (chat.message_count_c ?? 0) + 2,
        last_message_c: coachText,
        session_date_c: now,
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: userText, time: now },
        { role: 'coach', text: coachText, time: now },
      ]);
      setPrompt('');
      refetchChat();
    } finally {
      setSending(false);
    }
  }

  async function handleUpdate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('chats_c').update({
        Id: id,
        Name: form.Name.trim(),
        target_role_c: form.target_role_c.trim(),
        topic_c: form.topic_c,
        status_c: form.status_c,
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Session updated');
      setEditOpen(false);
      refetchChat();
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAdvice() {
    if (!chat) return;
    setBusyAction('milestone');
    try {
      const lastCoach = [...messages].reverse().find((m) => m.role === 'coach')?.text;
      const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.text;
      const title = lastUser
        ? `Coach action: ${lastUser.slice(0, 80)}`
        : `Coach action: ${chat.Name}`.slice(0, 120);
      const { milestoneId, roadmapName } = await createMilestoneInActiveRoadmap({
        title,
        phase: 'Phase 1: Coach Actions',
        notes: lastCoach || chat.last_message_c || '',
        priority: 'Medium',
        dueInDays: 7,
      });
      toast.success(`Saved to ${roadmapName}`);
      navigate(`/milestones/${milestoneId}`);
    } catch (err) {
      toast.error(err?.message || 'Could not save advice as a milestone');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await sdk.table('chats_c').remove(id);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Session deleted');
      navigate('/coach');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/coach">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to AI Coach</span>
        </Link>
      </Button>

      {loading && chat === undefined ? (
        <DetailSkeleton />
      ) : error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={refetchChat}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !chat ? (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="font-medium">Session not found</p>
            <Button size="sm" variant="outline" asChild>
              <Link to="/coach">Return to AI Coach</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight">
                  {chat.Name}
                </h1>
                <Badge
                  variant="outline"
                  className={cn(CHAT_STATUS_STYLES[chat.status_c])}
                >
                  {chat.status_c}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {chat.target_role_c} · {chat.topic_c} ·{' '}
                {chat.session_date_c ? formatRelativeTime(chat.session_date_c) : '—'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <ApperIcon name="Pencil" size={15} />
                    <span>Edit</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="font-heading">Edit Session</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleUpdate} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-ch-name">Session Title *</Label>
                      <Input
                        id="edit-ch-name"
                        required
                        placeholder="e.g. Mock Interview Prep"
                        value={form.Name}
                        onChange={(e) => setForm((p) => ({ ...p, Name: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-ch-role">Target Role *</Label>
                      <Input
                        id="edit-ch-role"
                        required
                        placeholder="e.g. Full-Stack AI Engineer"
                        value={form.target_role_c}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, target_role_c: e.target.value }))
                        }
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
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
                      <div className="space-y-1.5">
                        <Label>Status</Label>
                        <Select
                          value={form.status_c}
                          onValueChange={(v) => setForm((p) => ({ ...p, status_c: v }))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CHAT_STATUSES.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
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
                    <AlertDialogTitle>Delete {chat.Name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes this coaching thread.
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
              <CardTitle className="font-heading text-lg">Coaching Thread</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {messages.map((msg, idx) => (
                  <div
                    key={`${msg.role}-${idx}`}
                    className={cn(
                      'rounded-2xl p-4 text-sm leading-relaxed',
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground ml-8'
                        : 'bg-muted text-foreground mr-8'
                    )}
                  >
                    <p className="text-[11px] font-semibold opacity-75 mb-1">
                      {msg.role === 'user' ? 'You' : 'Sensei AI Coach'}
                    </p>
                    <p>{msg.text}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendMessage} className="flex flex-col gap-2 pt-2 border-t border-border sm:flex-row">
                <Textarea
                  rows={2}
                  className="flex-1"
                  placeholder="Ask Sensei about interview prep, skill gaps, or resume bullets..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
                <Button type="submit" disabled={sending || !prompt.trim()} className="sm:self-end">
                  {sending ? (
                    <>
                      <ApperIcon name="LoaderCircle" size={16} className="animate-spin" />
                      <span>Sending…</span>
                    </>
                  ) : (
                    <>
                      <ApperIcon name="Send" size={16} />
                      <span>Send</span>
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <ConnectedActions
            title="Turn Advice Into Action"
            description="Send what the Coach said to the tool that tracks it."
            busy={busyAction}
            actions={[
              { key: 'milestone', label: 'Save Advice as Milestone', icon: 'CheckCircle2', variant: 'default', onClick: handleSaveAdvice },
              TOPIC_LINKS[chat.topic_c] && {
                key: 'topic',
                label: TOPIC_LINKS[chat.topic_c].label,
                icon: TOPIC_LINKS[chat.topic_c].icon,
                to: TOPIC_LINKS[chat.topic_c].to,
              },
            ]}
          />
        </>
      )}
    </div>
  );
}
