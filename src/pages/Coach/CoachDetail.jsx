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

function buildCoachReply(question, role, topic) {
  return `For ${role} (${topic}): Focus on "${question.trim()}" by pairing a measurable project outcome with concrete architecture trade-offs. Add a 2-week milestone in your Roadmap and verify your readiness score on the Dashboard.`;
}

export default function CoachDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sending, setSending] = useState(false);
  const [prompt, setPrompt] = useState('');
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
    const coachText = buildCoachReply(userText, chat.target_role_c, chat.topic_c);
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
        </>
      )}
    </div>
  );
}
