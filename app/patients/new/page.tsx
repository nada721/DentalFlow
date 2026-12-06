import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function addPatient(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("clinic_id").eq("id", user!.id).single();
  const { error } = await supabase.from("patients").insert({
    clinic_id: profile!.clinic_id,
    coordinator_id: user!.id,
    full_name: String(formData.get("full_name")),
    phone: String(formData.get("phone")),
    lead_source: String(formData.get("lead_source")),
    interested_in: String(formData.get("interested_in") || "") || null,
  });
  if (error) throw new Error(error.message);
  redirect("/patients");
}

const sources = ["WhatsApp", "Instagram", "Facebook", "Call", "Referral", "Other"];

export default function NewPatient() {
  return (
    <main>
      <Link href="/patients" className="text-sm text-slate-600 underline dark:text-slate-400">رجوع</Link>
      <h1 className="mb-5 mt-3 text-xl font-bold">استفسار جديد</h1>
      <form action={addPatient} className="space-y-4">
        <div><label className="label">اسم المريض</label><input name="full_name" required className="field" /></div>
        <div><label className="label">رقم الهاتف</label><input name="phone" required dir="ltr" inputMode="tel" className="field" /></div>
        <div><label className="label">مصدر الاستفسار</label>
          <select name="lead_source" className="field">{sources.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        <div><label className="label">مهتم بـ</label><input name="interested_in" placeholder="تقويم، زراعة، تبييض..." className="field" /></div>
        <button className="btn w-full">حفظ</button>
      </form>
    </main>
  );
}
