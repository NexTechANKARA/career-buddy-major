import { useState } from 'react';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import { useAuth } from '@/layouts/RootLayout';
import { PROFILES } from '@/services/userPermissions';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ListSkeleton } from '@/components/PageSkeleton';
import { toast } from 'sonner';

export const route = {
  path: '/team',
  layout: 'owner',
  access: "profile === 'Admin_c'",
};

export default function Team() {
  const { user } = useAuth();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteProfile, setInviteProfile] = useState('Member_c');
  const [inviting, setInviting] = useState(false);

  const { data: membersData, loading, error, run: refetchMembers } = useFetch(async () => {
    const res = await sdk.teams.getMembers(0, 50);
    return res.data ?? [];
  }, []);

  const { data: invitedData, run: refetchInvited } = useFetch(async () => {
    const res = await sdk.teams.getInvitedMembers(0, 50);
    return res.data ?? [];
  }, []);

  const members = membersData ?? [];
  const invited = invitedData ?? [];
  const profileKeys = Object.keys(PROFILES);

  async function handleInvite(e) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      await sdk.teams.inviteUsers({
        invitations: [{ email: inviteEmail.trim(), profileName: inviteProfile }],
      });
      toast.success(`Invitation sent to ${inviteEmail.trim()}`);
      setInviteEmail('');
      refetchInvited();
    } catch (err) {
      toast.error(err?.message || 'Failed to invite member');
    } finally {
      setInviting(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Team &amp; Mentors</h1>
        <p className="text-sm text-muted-foreground">
          Manage student and coach access to AI Career Buddy.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">Invite Member</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleInvite} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="invite-email">Email Address</Label>
              <Input
                id="invite-email"
                type="email"
                required
                placeholder="student@university.edu"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="w-full sm:w-52 space-y-1.5">
              <Label>Profile</Label>
              <Select value={inviteProfile} onValueChange={setInviteProfile}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {profileKeys.map((k) => (
                    <SelectItem key={k} value={k}>
                      {PROFILES[k].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={inviting}>
              {inviting ? (
                <>
                  <ApperIcon name="LoaderCircle" size={16} className="animate-spin" />
                  <span>Inviting…</span>
                </>
              ) : (
                'Send Invite'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-lg">
            Active Members ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading && membersData === undefined ? (
            <ListSkeleton rows={3} />
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : members.length === 0 ? (
            <p className="text-sm text-muted-foreground">No members found.</p>
          ) : (
            members.map((m) => {
              const isSelf = String(m.id) === String(user?.userId);
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {m.name} {isSelf && <Badge variant="secondary">You</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{m.email}</p>
                  </div>
                  <Badge variant="outline">
                    {PROFILES[m.profile?.name]?.label ?? m.profile?.name ?? 'Member'}
                  </Badge>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {invited.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-lg">
              Pending Invitations ({invited.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {invited.map((inv) => (
              <div
                key={inv.invitationId}
                className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm"
              >
                <span className="truncate">{inv.invitedEmail}</span>
                <Badge variant="outline">Pending</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
