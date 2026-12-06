import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export default async function PatientsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("full_name, role, clinics(name)").eq("id", user!.id).maybeSingle();
  const { data: patients } = await supabase
    .from("patients")
    .select("id, patient_code, full_name, phone, lead_source, status, next_followup_date")
    .order("created_at", { ascending: false });

  const clinic = (profile?.clinics as unknown as { name: string } | null)?.name;

  return (
    <main>
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{clinic ?? "DentalFlow"}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {profile?.full_name} · {profile?.role === "admin" ? "مدير" : "منسق"}
          </p>
        </div>
        <form action={signOut}><button className="text-sm text-slate-600 underline dark:text-slate-400">خروج</button></form>
      </header>

      <Link href="/patients/new" className="btn mb-5 block text-center">إضافة مريض</Link>

      {!patients?.length ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-slate-600 dark:border-slate-700 dark:text-slate-400">
          لا يوجد مرضى بعد. أضف أول استفسار.
        </p>
      ) : (
        <ul className="space-y-3">
          {patients.map((p) => (
            <li key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-medium">{p.full_name}</span>
                <span dir="ltr" className="text-sm text-slate-500">{p.patient_code}</span>
              </div>
              <div className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                <span dir="ltr">{p.phone}</span> · {p.lead_source}
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className={p.status === "started_treatment" ? "text-teal-700 dark:text-teal-400" : "text-amber-700 dark:text-amber-400"}>
                  {p.status === "started_treatment" ? "بدأ العلاج" : "لم يبدأ العلاج"}
                </span>
                {p.next_followup_date && <span className="text-slate-500">المتابعة: <span dir="ltr">{p.next_followup_date}</span></span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
