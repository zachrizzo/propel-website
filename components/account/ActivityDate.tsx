"use client";

import { useEffect, useState } from "react";

const formatDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export function ActivityDate({ iso, label }: { iso: string; label: string }) {
  const [localLabel, setLocalLabel] = useState("");

  useEffect(() => {
    const date = new Date(iso);
    const now = new Date();
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    setLocalLabel(
      date.toDateString() === now.toDateString() ? "Today"
        : date.toDateString() === yesterday.toDateString() ? "Yesterday"
        : formatDate.format(date),
    );
  }, [iso]);

  return <time dateTime={iso} title={label}>{localLabel || label}</time>;
}
