'use client';

export function DeleteAccountButton({ label, confirmText }: { label: string; confirmText: string }) {
  async function remove() {
    if (!window.confirm(confirmText)) return;
    await fetch('/api/account', { method: 'DELETE' });
    window.location.href = '/';
  }
  return (
    <button onClick={remove} className="text-sm text-muted underline hover:text-foreground">
      {label}
    </button>
  );
}
