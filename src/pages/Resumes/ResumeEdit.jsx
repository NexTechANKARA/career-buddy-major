import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/PageSkeleton';
import { toast } from 'sonner';
import ResumeFormFields from './ResumeFormFields';

export const route = { path: '/resumes/:id/edit', layout: 'owner', access: 'authenticated' };

const FIELDS = [
  'Id',
  'Name',
  'target_role_c',
  'full_name_c',
  'contact_email_c',
  'contact_phone_c',
  'summary_c',
  'skills_list_c',
  'experience_c',
  'status_c',
  'is_active_c',
];

export default function ResumeEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);

  const { data: resume, loading, error } = useFetch(async () => {
    const res = await sdk.table('resumes_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  useEffect(() => {
    if (resume) {
      setForm({
        Name: resume.Name ?? '',
        target_role_c: resume.target_role_c ?? '',
        full_name_c: resume.full_name_c ?? '',
        contact_email_c: resume.contact_email_c ?? '',
        contact_phone_c: resume.contact_phone_c ?? '',
        summary_c: resume.summary_c ?? '',
        skills_list_c: resume.skills_list_c ?? '',
        experience_c: resume.experience_c ?? '',
        status_c: resume.status_c ?? 'Draft',
        is_active_c: Boolean(resume.is_active_c),
      });
    }
  }, [resume]);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('resumes_c').update({
        Id: id,
        ...form,
        is_active_c: Boolean(form.is_active_c),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('Resume updated');
      navigate(`/resumes/${id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to={`/resumes/${id}`}>
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Resume</span>
        </Link>
      </Button>

      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Edit Resume</h1>
        <p className="text-sm text-muted-foreground">
          Update target role, skills, or experience details.
        </p>
      </div>

      {loading || !form ? (
        <DetailSkeleton />
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <ResumeFormFields
          form={form}
          onChange={handleChange}
          onSubmit={handleSubmit}
          onCancel={() => navigate(`/resumes/${id}`)}
          saving={saving}
          submitLabel="Save Changes"
        />
      )}
    </div>
  );
}
