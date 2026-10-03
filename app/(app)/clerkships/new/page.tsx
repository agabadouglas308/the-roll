import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import NewClerkshipForm from '@/components/clerk/NewClerkshipForm';

export default async function NewClerkship() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from('profiles').select('verification').eq('id', user!.id).single();
  if (profile?.verification !== 'verified') redirect('/clerkships');

  return (
    <>
      <h1 className="mb-4 text-[28px]">Post a clerkship</h1>
      <NewClerkshipForm />
    </>
  );
}
