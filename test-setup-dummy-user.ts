import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function run() {
  // 1. Create a dummy user in auth.users
  const { data, error } = await supabase.auth.admin.createUser({
    email: 'test@promogen.com',
    password: 'password123',
    email_confirm: true
  });
  
  if (error && error.message !== 'User already registered') {
    console.error(error);
    process.exit(1);
  }
  
  const user = data.user;
  if (!user) {
    const { data: existing } = await supabase.from('users').select('id').eq('email', 'test@promogen.com').single();
    console.log(existing?.id);
  } else {
    console.log(user.id);
  }
}
run();
