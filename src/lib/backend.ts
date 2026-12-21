"use client";
import { createClient } from "@aws-amplifygen3/backend-client-js";

// One browser client for sign-in and data. Anon until a user signs in; row level security does the rest.
let client: ReturnType<typeof createClient> | undefined;

export function backend() {
  if (!client) {
    client = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!);
  }
  return client;
}

/** A random tag kept in this browser so a visitor can find their own requests in the sample café. */
export function visitorTag(): string {
  const key = "missed-sales-visitor";
  let tag = localStorage.getItem(key);
  if (!tag) {
    tag = crypto.randomUUID().slice(0, 12);
    localStorage.setItem(key, tag);
  }
  return tag;
}

export const DEMO_SHOP_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_COUNTER_CODE = "cafe-nour";
