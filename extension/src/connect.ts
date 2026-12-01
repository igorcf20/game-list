// Roda na página /extensao do site. Quando o site mostra o código, guarda e confirma.
function tryConnect(): boolean {
  const el = document.getElementById('bg-extension-token');
  const token = el?.dataset.token;
  if (!token) return false;
  chrome.runtime.sendMessage({ type: 'connected', token }, () => {
    window.postMessage({ type: 'bg-extension-connected' }, window.location.origin);
  });
  return true;
}

if (!tryConnect()) {
  const observer = new MutationObserver(() => {
    if (tryConnect()) observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => observer.disconnect(), 10 * 60_000);
}
