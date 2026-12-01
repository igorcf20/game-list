'use client';

import { useState } from 'react';

export function DeleteAccountButton({ label, confirmText, failedText }: { label: string; confirmText: string; failedText: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    if (!window.confirm(confirmText)) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch('/api/account', { method: 'DELETE' });
      if (res.ok) {
        window.location.href = '/';
        return;
      }
    } catch {
      // cai no aviso abaixo
    }
    setFailed(true);
    setBusy(false);
  }

  return (
    <div>
      <button
        onClick={remove}
        disabled={busy}
        className="text-sm text-dust underline decoration-seam underline-offset-4 hover:text-chalk disabled:opacity-50"
      >
        {label}
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-warn-fg">
          {failedText}
        </p>
      )}
    </div>
  );
}
