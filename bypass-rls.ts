import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function run() {
  const { error } = await supabase.rpc('exec_sql', { sql_query: "CREATE POLICY \"Testing allow all reads jobs\" ON public.jobs FOR SELECT USING (true);" });
  console.log("RPC Error (if any):", error?.message);
}
run();
