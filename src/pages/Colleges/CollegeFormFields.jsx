import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { COLLEGE_TYPES } from '@/lib/careerConstants';

export default function CollegeFormFields({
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
        <h2 className="font-heading text-lg font-bold">Institution Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="col-name">College Name *</Label>
            <Input
              id="col-name"
              required
              placeholder="e.g. IIT Madras"
              value={form.Name}
              onChange={(e) => onChange('Name', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Institution Type</Label>
            <Select
              value={form.type_c}
              onValueChange={(v) => onChange('type_c', v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COLLEGE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="col-city">City *</Label>
            <Input
              id="col-city"
              required
              placeholder="e.g. Chennai"
              value={form.location_c}
              onChange={(e) => onChange('location_c', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="col-state">State</Label>
            <Input
              id="col-state"
              placeholder="e.g. Tamil Nadu"
              value={form.state_c}
              onChange={(e) => onChange('state_c', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-heading text-lg font-bold">Rankings &amp; Programs</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="col-rank">NIRF Rank</Label>
            <Input
              id="col-rank"
              type="number"
              min={1}
              placeholder="1"
              value={form.nirf_rank_c}
              onChange={(e) => onChange('nirf_rank_c', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="col-rating">Student Rating (1-5)</Label>
            <Input
              id="col-rating"
              type="number"
              step="0.1"
              min={1}
              max={5}
              placeholder="4.8"
              value={form.rating_c}
              onChange={(e) => onChange('rating_c', e.target.value)}
            />
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5">
            <Label htmlFor="col-saved" className="cursor-pointer">
              Shortlisted
            </Label>
            <Switch
              id="col-saved"
              checked={Boolean(form.is_saved_c)}
              onCheckedChange={(v) => onChange('is_saved_c', v)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="col-courses">Key Programs</Label>
          <Input
            id="col-courses"
            placeholder="e.g. B.Tech CSE, M.Tech AI & Data Science"
            value={form.courses_c}
            onChange={(e) => onChange('courses_c', e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="col-web">Website</Label>
          <Input
            id="col-web"
            placeholder="https://www.iitm.ac.in"
            value={form.website_c}
            onChange={(e) => onChange('website_c', e.target.value)}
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
