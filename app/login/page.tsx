"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")), password = String(f.get("password"));
    const supabase = createClient();

    if (signup) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) { setError(error.message); setBusy(false); return; }
      if (!data.session) { setError("فعّل الدخول بدون تأكيد البريد من إعدادات Supabase (راجع README)."); setBusy(false); return; }
      const { error: rpcError } = await supabase.rpc("create_clinic_with_admin", {
        clinic_name: String(f.get("clinic")), admin_name: String(f.get("name")),
      });
      if (rpcError) { setError(rpcError.message); setBusy(false); return; }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setError("البريد أو كلمة السر غير صحيحة."); setBusy(false); return; }
    }
    router.push("/patients"); router.refresh();
  }

  return (
    <main className="pt-10">
      <h1 className="mb-1 text-2xl font-bold">DentalFlow</h1>
      <p className="mb-6 text-slate-600 dark:text-slate-400">
        {signup ? "سجّل عيادتك الجديدة" : "سجّل الدخول لمتابعة المرضى"}
      </p>
      <form onSubmit={onSubmit} className="space-y-4">
        {signup && (<>
          <div><label className="label">اسم العيادة</label><input name="clinic" required className="field" /></div>
          <div><label className="label">اسمك</label><input name="name" required className="field" /></div>
        </>)}
        <div><label className="label">البريد الإلكتروني</label><input name="email" type="email" required dir="ltr" className="field" /></div>
        <div><label className="label">كلمة السر</label><input name="password" type="password" minLength={6} required dir="ltr" className="field" /></div>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button className="btn w-full" disabled={busy}>{signup ? "إنشاء العيادة" : "دخول"}</button>
      </form>
      <button onClick={() => setSignup(!signup)} className="mt-4 text-sm text-teal-700 underline dark:text-teal-400">
        {signup ? "عندي حساب بالفعل" : "تسجيل عيادة جديدة"}
      </button>
    </main>
  );
}
