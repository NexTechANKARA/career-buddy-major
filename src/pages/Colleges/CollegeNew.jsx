import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import CollegeFormFields from './CollegeFormFields';

export const route = { path: '/colleges/new', layout: 'owner', access: 'authenticated' };

export default function CollegeNew() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    Name: '',
    location_c: '',
    state_c: '',
    type_c: 'Government',
    nirf_rank_c: '',
    rating_c: '4.5',
    courses_c: '',
    website_c: '',
    is_saved_c: false,
  });

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('colleges_c').create({
        ...form,
        nirf_rank_c: form.nirf_rank_c ? Number(form.nirf_rank_c) : null,
        rating_c: form.rating_c ? Number(form.rating_c) : null,
        is_saved_c: Boolean(form.is_saved_c),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('College added');
      navigate(`/colleges/${res.data[0].Id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/colleges">
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to Colleges</span>
        </Link>
      </Button>

      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Add College</h1>
        <p className="text-sm text-muted-foreground">
          Add an institution to your comparison directory.
        </p>
      </div>

      <CollegeFormFields
        form={form}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onCancel={() => navigate('/colleges')}
        saving={saving}
        submitLabel="Add College"
      />
    </div>
  );
}
