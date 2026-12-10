// @ts-nocheck -- Supabase runs this entry point in Deno, not in Next.js.

import { retiredAccountDeletion } from "./handler.ts";

Deno.serve(retiredAccountDeletion);
