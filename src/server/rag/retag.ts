/**
 * Change the domain of chunks already in ChromaDB, without parsing or embedding again.
 *
 *   npm run retag -- India_Investor_All_Documents.pdf --domain general
 *
 * The first argument is the source file name as stored in the chunk metadata (the PDF's
 * file name, no folder). Documents tagged "general" match every domain filter in rag_search.
 * src/server/rag/retag.ts
 */
import { ChromaClient } from "chromadb";

const DOMAINS = ["general", "tax", "investing"] as const;
const BATCH = 500;

async function main(): Promise<void> {
  const [source, flag, domain] = process.argv.slice(2);
  if (!source || flag !== "--domain" || !(DOMAINS as readonly string[]).includes(domain)) {
    throw new Error(`Usage: npm run retag -- <source.pdf> --domain ${DOMAINS.join("|")}`);
  }

  const client = new ChromaClient({ path: process.env.CHROMA_URL ?? "http://localhost:8000" });
  const collection = await client.getCollection({ name: "finance_docs" });

  let updated = 0;
  for (let offset = 0; ; offset += BATCH) {
    const page = await collection.get({ where: { source }, include: ["metadatas"], limit: BATCH, offset });
    if (!page.ids.length) break;
    await collection.update({
      ids: page.ids,
      metadatas: page.metadatas.map((meta) => ({ ...(meta ?? {}), domain })),
    });
    updated += page.ids.length;
  }

  if (!updated) throw new Error(`No chunks found with source "${source}".`);
  console.log(`Set domain=${domain} on ${updated} chunks of ${source}.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
