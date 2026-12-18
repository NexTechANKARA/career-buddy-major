import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import ApperIcon from '@/components/ApperIcon';
import { RESUME_STATUSES } from '@/lib/careerConstants';

export default function ResumeFormFields({
  form,
  onChange,
  onSubmit,
  onCancel,
  saving,
  submitLabel,
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-heading text-lg font-bold">Resume Identity &amp; Role</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="resume-name">Resume Title *</Label>
            <Input
              id="resume-name"
              required
              placeholder="e.g. Full-Stack AI Engineer v4"
              value={form.Name}
              onChange={(e) => onChange('Name', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="resume-role">Target Role *</Label>
            <Input
              id="resume-role"
              required
              placeholder="e.g. Full-Stack AI Engineer"
              value={form.target_role_c}
              onChange={(e) => onChange('target_role_c', e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="resume-status">Status</Label>
            <Select
              value={form.status_c}
              onValueChange={(v) => onChange('status_c', v)}
            >
              <SelectTrigger id="resume-status">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {RESUME_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border px-4 py-3">
            <div>
              <Label htmlFor="resume-active" className="cursor-pointer">
                Primary Resume
              </Label>
              <p className="text-xs text-muted-foreground">
                Use as default context for AI Coach
              </p>
            </div>
            <Switch
              id="resume-active"
              checked={Boolean(form.is_active_c)}
              onCheckedChange={(v) => onChange('is_active_c', v)}
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-heading text-lg font-bold">Candidate Contact</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="resume-fullname">Candidate Name *</Label>
            <Input
              id="resume-fullname"
              required
              placeholder="e.g. Aarav Sharma"
              value={form.full_name_c}
              onChange={(e) => onChange('full_name_c', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="resume-email">Contact Email</Label>
            <Input
              id="resume-email"
              type="email"
              placeholder="name@example.com"
              value={form.contact_email_c}
              onChange={(e) => onChange('contact_email_c', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="resume-phone">Contact Phone</Label>
            <Input
              id="resume-phone"
              placeholder="+91 98765 43210"
              value={form.contact_phone_c}
              onChange={(e) => onChange('contact_phone_c', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-heading text-lg font-bold">Skills &amp; Experience</h2>
        <div className="space-y-1.5">
          <Label htmlFor="resume-skills">Verified Skills</Label>
          <Input
            id="resume-skills"
            placeholder="React, TypeScript, Node.js, PostgreSQL, Python"
            value={form.skills_list_c}
            onChange={(e) => onChange('skills_list_c', e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="resume-summary">Professional Summary</Label>
          <Textarea
            id="resume-summary"
            rows={3}
            placeholder="Concise 2-3 sentence summary highlighting impact and target role..."
            value={form.summary_c}
            onChange={(e) => onChange('summary_c', e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="resume-experience">Experience &amp; Projects</Label>
          <Textarea
            id="resume-experience"
            rows={5}
            placeholder="List key internships, projects, and measurable outcomes (one per line)..."
            value={form.experience_c}
            onChange={(e) => onChange('experience_c', e.target.value)}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? (
            <>
              <ApperIcon name="LoaderCircle" size={16} className="animate-spin" />
              <span>Saving…</span>
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </form>
  );
}
