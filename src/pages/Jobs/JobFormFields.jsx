import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import ApperIcon from '@/components/ApperIcon';
import LookupPicker from '@/components/LookupPicker';
import { JOB_STATUSES, WORK_MODES } from '@/lib/careerConstants';

export default function JobFormFields({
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
        <h2 className="font-heading text-lg font-bold">Role &amp; Company</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="job-title">Job Title *</Label>
            <Input
              id="job-title"
              required
              placeholder="e.g. Full-Stack AI Engineer"
              value={form.Name}
              onChange={(e) => onChange('Name', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-company">Company *</Label>
            <Input
              id="job-company"
              required
              placeholder="e.g. Sarvam Labs"
              value={form.company_c}
              onChange={(e) => onChange('company_c', e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="job-location">Location</Label>
            <Input
              id="job-location"
              placeholder="e.g. Bengaluru"
              value={form.location_c}
              onChange={(e) => onChange('location_c', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Work Mode</Label>
            <Select
              value={form.work_mode_c}
              onValueChange={(v) => onChange('work_mode_c', v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WORK_MODES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Application Stage</Label>
            <Select
              value={form.status_c}
              onValueChange={(v) => onChange('status_c', v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {JOB_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-heading text-lg font-bold">Fit &amp; Application Details</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="job-salary">Compensation</Label>
            <Input
              id="job-salary"
              placeholder="e.g. 16 - 22 LPA"
              value={form.salary_range_c}
              onChange={(e) => onChange('salary_range_c', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-match">Match Score (%)</Label>
            <Input
              id="job-match"
              type="number"
              min={0}
              max={100}
              placeholder="85"
              value={form.match_score_c}
              onChange={(e) => onChange('match_score_c', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-url">Apply Link</Label>
            <Input
              id="job-url"
              placeholder="https://careers.company.com/role"
              value={form.apply_url_c}
              onChange={(e) => onChange('apply_url_c', e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="job-skills">Required Skills</Label>
          <Input
            id="job-skills"
            placeholder="React, TypeScript, System Design"
            value={form.required_skills_c ?? ''}
            onChange={(e) => onChange('required_skills_c', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Comma-separated. Used to score your fit against the Skill Matrix and resume.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label>Applied With Resume</Label>
          <LookupPicker
            table="resumes_c"
            searchField="Name"
            value={form.resume_c?.Id ?? form.resume_c ?? null}
            onChange={(id) => onChange('resume_c', id)}
            clearable
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="job-notes">Role Notes</Label>
          <Textarea
            id="job-notes"
            rows={4}
            placeholder="Interview dates, key requirements, or referral contacts..."
            value={form.notes_c}
            onChange={(e) => onChange('notes_c', e.target.value)}
          />
        </div>
      </div>

      <div className="flex justify-end gap-3">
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
