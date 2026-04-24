import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function run() {
  const userId = "263f59ed-4be5-4222-9b6b-0cc30ad46f43";
  
  // Clean up any weird state first
  await supabase.from("users").delete().eq("id", userId);
  
  const { error } = await supabase.from("users").insert({
    id: userId,
    email: "test@promogen.com",
    credits: 100
  });
  console.log(error ? error.message : "Success");
}
run();
