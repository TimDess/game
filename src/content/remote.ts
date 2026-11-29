import { getBrowserClient } from "@/lib/supabase/browser";
import { registerPublishedContent } from "./index";

let loading: Promise<number> | null = null;

/**
 * Charge une fois par visite les contenus publiés en base et les ajoute aux pioches.
 * Sans réseau ou sans comptes configurés, les packs embarqués suffisent : rien ne bloque la partie.
 */
export function loadPublishedContent(): Promise<number> {
  const client = getBrowserClient();
  if (!client) return Promise.resolve(0);
  loading ??= (async () => {
    const { data, error } = await client.from("content_items").select("payload").eq("status", "published").limit(2000);
    if (error || !data) return 0;
    return registerPublishedContent(data.map((row) => row.payload));
  })().catch(() => 0);
  return loading;
}
