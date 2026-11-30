'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function SyncButton({ label, busyLabel, errorLabel }: { label: string; busyLabel: string; errorLabel: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function sync() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch('/api/sync/steam', { method: 'POST' });
      if (!res.ok) setFailed(true);
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="flex items-center gap-2">
      {failed && <span role="alert" className="text-sm text-warn-fg">{errorLabel}</span>}
      <button
      onClick={sync}
      disabled={busy}
      className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium hover:border-foreground disabled:opacity-60"
    >
        {busy ? busyLabel : label}
      </button>
    </span>
  );
}
