import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

async function run() {
  const models = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`);
  const json = await models.json();
  console.log(json.models.map((m: any) => m.name).filter((n: string) => n.includes("gemini")));
}
run();
