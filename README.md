# DentalFlow

1. أنشئ ملف `.env.local` (انسخ `.env.local.example`) وضع فيه:
   - NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY
   من Supabase: Project Settings > API.
2. في Supabase: Authentication > Sign In / Providers > Email، وأوقف "Confirm email".
3. `npm install` ثم `npm run dev` وافتح http://localhost:3000
