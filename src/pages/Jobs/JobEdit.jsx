import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/PageSkeleton';
import { toast } from 'sonner';
import JobFormFields from './JobFormFields';

export const route = { path: '/jobs/:id/edit', layout: 'owner', access: 'authenticated' };

const FIELDS = [
  'Id',
  'Name',
  'company_c',
  'location_c',
  'work_mode_c',
  'salary_range_c',
  'match_score_c',
  'status_c',
  'apply_url_c',
  'notes_c',
  'required_skills_c',
  'resume_c',
];

export default function JobEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);

  const { data: job, loading, error } = useFetch(async () => {
    const res = await sdk.table('jobs_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  useEffect(() => {
    if (job) {
      setForm({
        Name: job.Name ?? '',
        company_c: job.company_c ?? '',
        location_c: job.location_c ?? '',
        work_mode_c: job.work_mode_c ?? 'Hybrid',
        salary_range_c: job.salary_range_c ?? '',
        match_score_c: String(job.match_score_c ?? 0),
        status_c: job.status_c ?? 'New',
        apply_url_c: job.apply_url_c ?? '',
        notes_c: job.notes_c ?? '',
        required_skills_c: job.required_skills_c ?? '',
        resume_c: job.resume_c?.Id ?? null,
      });
    }
  }, [job]);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('jobs_c').update({
        Id: id,
        ...form,
        resume_c: form.resume_c?.Id ?? form.resume_c ?? null,
        match_score_c: Math.min(100, Math.max(0, Number(form.match_score_c) || 0)),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Job updated');
      navigate(`/jobs/${id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to={`/jobs/${id}`}>
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Job</span>
        </Link>
      </Button>

      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Edit Job</h1>
      </div>

      {loading || !form ? (
        <DetailSkeleton />
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <JobFormFields
          form={form}
          onChange={handleChange}
          onSubmit={handleSubmit}
          onCancel={() => navigate(`/jobs/${id}`)}
          saving={saving}
          submitLabel="Save Changes"
        />
      )}
    </div>
  );
}
