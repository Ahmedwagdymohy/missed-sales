import "server-only";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

// A service_role client: bypasses row level security. Server code only, never sent to a browser.
let client: ReturnType<typeof createClient> | undefined;

export function adminBackend() {
  if (!client) {
    const url = process.env.AMPLIFY_BACKEND_URL;
    if (!url) throw new Error("AMPLIFY_BACKEND_URL is not set");
    client = createClient(url, { awsCredentialsProvider: fromNodeProviderChain() });
  }
  return client;
}

export const DEMO_SHOP_ID = "00000000-0000-4000-8000-000000000001";

let lastDemoRefresh = 0;

/** Keeps the sample café's dates current. At most once an hour per server instance. */
export async function refreshDemoShop(): Promise<void> {
  if (Date.now() - lastDemoRefresh < 60 * 60 * 1000) return;
  lastDemoRefresh = Date.now();
  const { error } = await adminBackend().rpc("refresh_demo_shop");
  if (error) {
    lastDemoRefresh = 0;
    console.error("refresh_demo_shop failed", error.code, error.message);
  }
}
