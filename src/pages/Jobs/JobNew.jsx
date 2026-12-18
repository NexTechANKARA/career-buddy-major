import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import JobFormFields from './JobFormFields';

export const route = { path: '/jobs/new', layout: 'owner', access: 'authenticated' };

export default function JobNew() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    Name: '',
    company_c: '',
    location_c: '',
    work_mode_c: 'Hybrid',
    salary_range_c: '',
    match_score_c: '80',
    status_c: 'Saved',
    apply_url_c: '',
    notes_c: '',
    required_skills_c: '',
    resume_c: null,
  });

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const { resume_c, ...rest } = form;
      const payload = {
        ...rest,
        match_score_c: Math.min(100, Math.max(0, Number(form.match_score_c) || 0)),
      };
      if (resume_c) payload.resume_c = resume_c?.Id ?? resume_c;
      const res = await sdk.table('jobs_c').create(payload);
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Job added to pipeline');
      navigate(`/jobs/${res.data[0].Id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/jobs">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Jobs</span>
        </Link>
      </Button>

      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Add Job Opportunity</h1>
      </div>

      <JobFormFields
        form={form}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onCancel={() => navigate('/jobs')}
        saving={saving}
        submitLabel="Add Job"
      />
    </div>
  );
}
