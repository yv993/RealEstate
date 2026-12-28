import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ChecksManager } from "@/components/admin/ChecksManager";

export default function AdminChecksPage() {
  // The layout already showed the "staff area is closed" notice; nothing to mount without it.
  if (!isSupabaseConfigured()) return null;
  return <ChecksManager />;
}
