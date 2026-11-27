import { Link, useNavigate } from 'react-router';
import { AuthShell } from '../../components/auth/auth-shell';
import { NewPassword } from '../../components/auth/reset-password';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/use-session';

// Linket i mailen til nulstilling lander her med en session. Siden står uden
// for RequireProfile, så en bruger uden navn og fødselsdag også kan vælge en ny
// adgangskode. Bagefter går det til forsiden, og RequireProfile sender videre
// til velkomsten, hvis profilen mangler.
export function ResetPassword() {
  const session = useSession();
  const navigate = useNavigate();
  const { t } = useI18n();

  if (session === undefined) return <LoadingScreen />;

  return (
    <AuthShell>
      {session ? (
        <NewPassword onDone={() => navigate('/', { replace: true })} />
      ) : (
        <>
          <h1 className="sv-display text-4xl lg:text-3xl 2xl:text-4xl">{t('newPassword.title')}</h1>
          <p className="mt-2 text-lg sv-muted lg:text-base 2xl:text-lg">{t('resetLink.expired')}</p>
          <Link to="/login" replace className="btn btn-primary btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg mt-8 w-full">
            {t('forgot.back')}
          </Link>
        </>
      )}
    </AuthShell>
  );
}
