import { createClient } from "@/lib/supabase/server";
import { type MemoryRow, type writeRecord } from "@/lib/saved-answers";

type Client = Awaited<ReturnType<typeof createClient>>;
export async function answerRows(client: Client, user: string): Promise<MemoryRow[]> {
  const pageSize = 250;
  const read = async (kind: string) => {
    const all: MemoryRow[] = [];
    for (let start = 0;; start += pageSize) {
      let query = client.from("agent_records").select("record_id,kind,payload,deleted,revision").eq("user_id", user).eq("kind", kind);
      if (kind === "source") query = query.eq("payload->entry->>kind", "saved_answer").eq("deleted", false)
        .neq("payload->entry->>sensitivity", "secret");
      const { data, error } = await query.order("record_id").range(start, start + pageSize - 1);
      if (error || !data) throw new Error("saved_answers_unavailable");
      all.push(...data as MemoryRow[]);
      if (data.length < pageSize) return all;
    }
  };
  return (await Promise.all(["source", "memory_control", "conflict"].map(read))).flat();
}

export async function writeAnswers(client: Client, records: ReturnType<typeof writeRecord>[]) {
  for (let i = 0; i < records.length; i += 100) {
    const batch = records.slice(i, i + 100);
    const { data, error } = await client.rpc("agent_put_records", { p_records: batch });
    if (error || !Array.isArray(data) || batch.some(record => !data.some(result =>
      result?.id === record.id && result?.accepted === true && result?.content_hash === record.content_hash))) {
      throw new Error("saved_answers_changed");
    }
  }
}
