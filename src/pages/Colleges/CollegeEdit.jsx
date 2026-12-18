import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { sdk } from '@/services/sdk';
import { useFetch } from '@/hooks/useFetch';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/PageSkeleton';
import { toast } from 'sonner';
import CollegeFormFields from './CollegeFormFields';

export const route = { path: '/colleges/:id/edit', layout: 'owner', access: 'authenticated' };

const FIELDS = [
  'Id',
  'Name',
  'location_c',
  'state_c',
  'type_c',
  'nirf_rank_c',
  'rating_c',
  'courses_c',
  'website_c',
  'is_saved_c',
];

export default function CollegeEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);

  const { data: college, loading, error } = useFetch(async () => {
    const res = await sdk.table('colleges_c').select(FIELDS).get(id);
    return res.data;
  }, [id]);

  useEffect(() => {
    if (college) {
      setForm({
        Name: college.Name ?? '',
        location_c: college.location_c ?? '',
        state_c: college.state_c ?? '',
        type_c: college.type_c ?? 'Government',
        nirf_rank_c: college.nirf_rank_c != null ? String(college.nirf_rank_c) : '',
        rating_c: college.rating_c != null ? String(college.rating_c) : '',
        courses_c: college.courses_c ?? '',
        website_c: college.website_c ?? '',
        is_saved_c: Boolean(college.is_saved_c),
      });
    }
  }, [college]);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await sdk.table('colleges_c').update({
        Id: id,
        ...form,
        nirf_rank_c: form.nirf_rank_c ? Number(form.nirf_rank_c) : null,
        rating_c: form.rating_c ? Number(form.rating_c) : null,
        is_saved_c: Boolean(form.is_saved_c),
      });
      if (res.messages?.length) toast.error(res.messages[0]);
      if (!res.data?.length) return;
      toast.success('College updated');
      navigate(`/colleges/${id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to={`/colleges/${id}`}>
          <ApperIcon name="ArrowLeft" size={16} />
          <span>Back to College</span>
        </Link>
      </Button>

      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Edit College</h1>
      </div>

      {loading || !form ? (
        <DetailSkeleton />
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <CollegeFormFields
          form={form}
          onChange={handleChange}
          onSubmit={handleSubmit}
          onCancel={() => navigate(`/colleges/${id}`)}
          saving={saving}
          submitLabel="Save Changes"
        />
      )}
    </div>
  );
}
