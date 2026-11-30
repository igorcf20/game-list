'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function SyncButton({ label, busyLabel }: { label: string; busyLabel: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function sync() {
    setBusy(true);
    try {
      await fetch('/api/sync/steam', { method: 'POST' });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={sync}
      disabled={busy}
      className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium hover:border-foreground disabled:opacity-60"
    >
      {busy ? busyLabel : label}
    </button>
  );
}
