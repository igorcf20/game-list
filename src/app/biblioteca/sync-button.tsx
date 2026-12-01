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
    <span className="flex flex-col items-start gap-2">
      {failed && <span role="alert" className="text-sm text-warn-fg">{errorLabel}</span>}
      <button
      onClick={sync}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-xl bg-glow px-4 py-3 text-sm font-semibold text-shelf transition hover:brightness-110 disabled:opacity-70"
    >
        {busy && <span className="spin inline-block h-3.5 w-3.5 rounded-full border-2 border-shelf/30 border-t-shelf" aria-hidden />}
        {busy ? busyLabel : label}
      </button>
    </span>
  );
}
