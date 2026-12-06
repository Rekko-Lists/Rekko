import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '@/lib/authService';
import { extractApiError } from '@/lib/apiErrors';
import { connectCommunityDiscord, linkDiscordAccount, readDiscordState } from '@/lib/discordService';
import { useAuthStore } from '@/store/useAuthStore';
import Seo from '@/components/seo/Seo';
import { seoPages } from '@/components/seo/pages';
import Spinner from '@/components/ui/common/Spinner';

/**
 * Vuelta de Discord. Segun el `state` es el login de siempre, vincular la
 * cuenta desde Settings o anadir el bot al servidor de una comunidad.
 */
export default function DiscordCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuthStore();
  const called = useRef(false);
  const [error, setError] = useState('');
  const [back, setBack] = useState('/login');

  useEffect(() => {
    if (called.current) return;
    called.current = true;

    const code = searchParams.get('code');
    const flow = readDiscordState(searchParams.get('state'));
    const target = flow?.kind === 'link' ? '/settings?section=connections' : flow?.kind === 'bot' ? `/c/${flow.slug}?tab=settings` : '/login';
    setBack(target);

    if (!flow) {
      setError('That Discord request did not start here. Try again from Rekko.');
      return;
    }
    if (!code) {
      // Cancelado en Discord: de vuelta a donde estaba.
      navigate(target, { replace: true });
      return;
    }

    async function exchange() {
      try {
        if (flow!.kind === 'link') {
          await linkDiscordAccount(code!);
          navigate(target, { replace: true });
        } else if (flow!.kind === 'bot') {
          await connectCommunityDiscord(flow!.slug, code!);
          navigate(target, { replace: true });
        } else {
          const { accessToken, refreshToken } = await authService.loginWithDiscord(code!);
          const fullUser = await authService.getMe(accessToken);
          login(fullUser, accessToken, refreshToken, true);
          navigate('/feed');
        }
      } catch (err) {
        if (flow!.kind === 'login') navigate('/login');
        else setError(extractApiError(err, 'Discord could not be connected. Try again.'));
      }
    }

    exchange();
  }, []);

  return (
    <div className="min-h-screen bg-app-bg flex items-center justify-center font-gabarito">
      <Seo
        title={seoPages.discordCallback.title}
        description={seoPages.discordCallback.description}
        canonicalPath={seoPages.discordCallback.path}
        noindex={seoPages.discordCallback.noindex}
      />
      {error ? (
        <div className="rk-card max-w-[420px] p-6 text-center">
          <p className="text-[18px] font-medium text-text-main">Discord was not connected</p>
          <p className="mt-2 text-sm text-text-secondary">{error}</p>
          <Link to={back} className="rk-btn rk-btn-primary mt-4 inline-flex">Go back</Link>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <Spinner />
          <p className="text-sm text-text-muted">Connecting with Discord...</p>
        </div>
      )}
    </div>
  );
}
