'use client';

import { useActionState, useEffect, useState } from 'react';
import { connectExtension } from './actions';

type Labels = { connect: string; waiting: string; connected: string; secret: string };

export function ConnectButton({ labels }: { labels: Labels }) {
  const [state, action, pending] = useActionState(connectExtension, { token: null });
  const [connected, setConnected] = useState(false);

  // O content script da extensão lê o token desta página e responde com esta mensagem.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source === window && e.data?.type === 'bg-extension-connected') setConnected(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (connected) {
    return <p role="status" className="shelve rounded-xl bg-plank-hi px-4 py-3 font-medium">{labels.connected}</p>;
  }

  return (
    <div className="space-y-3">
      <form action={action}>
        <button
          disabled={pending}
          className="rounded-xl bg-glow px-5 py-3 font-semibold text-shelf transition hover:brightness-110 disabled:opacity-70"
        >
          {labels.connect}
        </button>
      </form>
      {state.token && (
        <div className="shelve space-y-2">
          <div id="bg-extension-token" data-token={state.token} hidden />
          <p role="status" className="text-sm text-dust">{labels.waiting}</p>
          <p className="text-xs text-dust">{labels.secret}</p>
        </div>
      )}
    </div>
  );
}
