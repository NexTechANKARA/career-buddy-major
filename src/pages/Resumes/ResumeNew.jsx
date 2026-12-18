import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import ResumeFormFields from './ResumeFormFields';

export const route = { path: '/resumes/new', layout: 'owner', access: 'authenticated' };

export default function ResumeNew() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    Name: '',
    target_role_c: '',
    full_name_c: '',
    contact_email_c: '',
    contact_phone_c: '',
    summary_c: '',
    skills_list_c: '',
    experience_c: '',
    status_c: 'Draft',
    is_active_c: false,
  });

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('resumes_c').create({
        ...form,
        is_active_c: Boolean(form.is_active_c),
      });
      if (res.messages?.length) {
        toast.error(res.messages[0]);
      }
      if (!res.data?.length) return;
      toast.success('Resume created');
      navigate(`/resumes/${res.data[0].Id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/resumes">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Resumes</span>
        </Link>
      </Button>

      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">New Resume</h1>
        <p className="text-sm text-muted-foreground">
          Add a role-tailored resume with verified skills and experience.
        </p>
      </div>

      <ResumeFormFields
        form={form}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onCancel={() => navigate('/resumes')}
        saving={saving}
        submitLabel="Create Resume"
      />
    </div>
  );
}
