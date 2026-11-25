import { config as loadEnv } from "dotenv";
import { provisionCommunity } from "../src/server/db/records";

loadEnv();
loadEnv({ path: ".env.local", override: true });

const DEMO_ID = "tenant_demo01";

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log("DATABASE_URL is not set. Skipping seed.");
    return;
  }

  try {
    await provisionCommunity({ id: DEMO_ID, slug: "demo", name: "Demo", description: "Sample community" });
    console.log(`Demo tenant ready: ${DEMO_ID}`);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "P2002") {
      console.log(`Demo tenant ready: ${DEMO_ID}`);
      return;
    }
    throw error;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
