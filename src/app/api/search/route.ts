import { buildIndex } from "@/lib/data/searchIndex";

export type { SearchIndex } from "@/lib/data/searchIndex";

export async function GET() {
  return Response.json(await buildIndex());
}
