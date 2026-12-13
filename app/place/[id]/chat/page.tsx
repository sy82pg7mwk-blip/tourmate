"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Section } from "@/lib/types";
import { ChatScreen } from "@/components/Chat";
import { Empty, Spinner } from "@/components/ui";

/** Full-screen chat of one place */
export default function PlaceChatPage() {
  const { id } = useParams<{ id: string }>();
  const [section, setSection] = useState<Section | null | undefined>(undefined);

  useEffect(() => {
    supabase()
      .from("sections")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => setSection((data as Section) ?? null));
  }, [id]);

  if (section === undefined) return <Spinner />;
  if (section === null)
    return (
      <div className="mx-auto max-w-xl space-y-3 p-4">
        <Empty>This place was not found — it may have been deleted.</Empty>
        <Link href="/" className="btn-secondary w-full">
          ← Places
        </Link>
      </div>
    );
  return <ChatScreen section={section} />;
}
