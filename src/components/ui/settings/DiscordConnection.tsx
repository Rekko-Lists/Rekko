import { useEffect, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import { getDiscordAccount, startDiscordLink, unlinkDiscordAccount } from '@/lib/discordService';
import { SettingsRow } from '@/components/ui/settings/SettingsKit';

/** Fila de Settings para vincular la cuenta de Discord. */
export default function DiscordConnection() {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getDiscordAccount(controller.signal)
      .then((res) => setLinked(res.linked))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  async function unlink() {
    setBusy(true);
    try {
      await unlinkDiscordAccount();
      setLinked(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsRow
      label="Discord"
      help="Link your Discord account so the Rekko bot knows it is you: press I watched it in a community's Discord server and the episode goes to your list."
    >
      {linked === null && <p className="text-sm text-text-secondary">Checking…</p>}
      {linked === true && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="flex items-center gap-1.5 text-sm text-status-green">
            <CheckCircle size={16} /> Discord linked
          </p>
          <button type="button" className="rk-btn-ghost" onClick={unlink} disabled={busy}>
            {busy ? 'Unlinking…' : 'Unlink'}
          </button>
        </div>
      )}
      {linked === false && (
        <button type="button" className="rk-btn-amber" onClick={startDiscordLink}>
          Link Discord
        </button>
      )}
    </SettingsRow>
  );
}
