import { useEffect } from 'react';
import { createBrowserRouter, Navigate, Outlet, ScrollRestoration, useMatches, useParams, type RouteObject } from 'react-router';
import { SkipLink } from './components/ui/skip-link';
import { useI18n, type Key } from './i18n/i18n';
import { AppLayout } from './layout/app-layout';
import { Case } from './pages/support/case';
import { Contact } from './pages/support/contact';
import { Feedback } from './pages/support/feedback';
import { GiftBuy } from './pages/gifts/gift-buy';
import { GiftCode } from './pages/gifts/gift-code';
import { GiftDetail } from './pages/gifts/gift-detail';
import { GiftRedeem } from './pages/gifts/gift-redeem';
import { Gifts } from './pages/gifts/gifts';
import { Help } from './pages/support/help';
import { Family } from './pages/account/family';
import { Invite } from './pages/invite/invite';
import { Pay } from './pages/pay/pay';
import { PayLink } from './pages/pay/pay-link';
import { Library } from './pages/library/library';
import { Login } from './pages/auth/login';
import { Orders } from './pages/orders/orders';
import { RequireProfile } from './layout/require-profile';
import { ResetPassword } from './pages/auth/reset-password';
import { RouteError } from './layout/route-error';
import { Settings, SettingsDetail } from './pages/account/settings';
import { Signup } from './pages/auth/signup';
import { BookEntry } from './pages/book/book-entry';
import { BookHome } from './pages/book/book-home';
import { Reader } from './pages/book/reader';
import { BookSetupFlow } from './pages/book/book-setup';
import { Facts } from './pages/book/facts';
import { Interview } from './pages/book/interview';
import { Memories } from './pages/book/memories';
import { Answers, AnswerTopic } from './pages/book/answers';
import { Outline } from './pages/book/outline';
import { Review, ReviewChapter } from './pages/book/review';
import { Sample } from './pages/book/sample';
import { Buy } from './pages/book/buy';
import { Story } from './pages/book/story';
import { Topics } from './pages/book/topics';
import { Welcome } from './pages/auth/welcome';
import { bookPath, casePath, giftPath, giftRedeemPath, invitePath, newBookPath, orderPath, payLinkPath } from './lib/paths';

const routes: RouteObject[] = [
  { path: '/login', element: <Login />, handle: { title: 'login.title' } },
  { path: '/signup', element: <Signup />, handle: { title: 'signup.title' } },
  { path: '/reset-password', element: <ResetPassword />, handle: { title: 'newPassword.title' } },
  { path: giftRedeemPath(':code'), element: <GiftRedeem />, handle: { title: 'giftRedeem.title' } },
  { path: '/gifts/redeem', element: <GiftCode />, handle: { title: 'giftCode.title' } },
  { path: invitePath(':token'), element: <Invite />, handle: { title: 'invite.title' } },
  { path: payLinkPath(':token'), element: <PayLink />, handle: { title: 'payer.signedOutTitle' } },
  { path: '/welcome', element: <Welcome />, handle: { title: 'welcome.title' } },
  {
    element: <RequireProfile />,
    children: [
      { path: newBookPath(), element: <BookSetupFlow />, handle: { title: 'newBook' } },
      { path: newBookPath(':step'), element: <BookSetupFlow />, handle: { title: 'newBook' } },
      { path: bookPath(':id'), element: <BookEntry /> },
      { path: bookPath(':id', 'setup', ':step'), element: <BookSetupFlow />, handle: { title: 'journey.step.setup' } },
      { path: bookPath(':id', 'story'), element: <Story />, handle: { title: 'story.title' } },
      { path: bookPath(':id', 'interview'), element: <Interview />, handle: { title: 'journey.step.interview' } },
      { path: bookPath(':id', 'topics'), element: <Topics />, handle: { title: 'topics.title' } },
      { path: bookPath(':id', 'memories'), element: <Memories />, handle: { title: 'memories.title' } },
      { path: bookPath(':id', 'facts'), element: <Facts />, handle: { title: 'facts.pageTitle' } },
      { path: bookPath(':id', 'outline'), element: <Outline />, handle: { title: 'outline.title' } },
      { path: bookPath(':id', 'review'), element: <Review />, handle: { title: 'review.title' } },
      { path: bookPath(':id', 'review', ':number'), element: <ReviewChapter />, handle: { title: 'review.title' } },
      { path: bookPath(':id', 'answers'), element: <Answers />, handle: { title: 'answers.title' } },
      { path: bookPath(':id', 'answers', ':topic'), element: <AnswerTopic />, handle: { title: 'answers.title' } },
      { path: bookPath(':id', 'sample'), element: <Sample />, handle: { title: 'sample.pageTitle' } },
      { path: bookPath(':id', 'buy'), element: <Buy />, handle: { title: 'buy.title' } },
      { path: bookPath(':id', 'pay'), element: <Pay />, handle: { title: 'buy.title' } },
      // Oplæsningen havde sin egen side; gamle links sendes til bogens trin.
      { path: bookPath(':id', 'voicing'), element: <BookEntry /> },
      {
        element: <AppLayout />,
        children: [
          {
            // Fejler en side i layoutet, bliver menuen stående.
            errorElement: <RouteError inLayout />,
            children: [
              { index: true, element: <Library />, handle: { title: 'nav.library' } },
              { path: '/gifts', element: <Gifts />, handle: { title: 'nav.gifts' } },
              { path: '/gifts/new', element: <GiftBuy />, handle: { title: 'gifts.giveTitle' } },
              { path: giftPath(':id'), element: <GiftDetail />, handle: { title: 'nav.gifts' } },
              { path: '/help', element: <Help />, handle: { title: 'nav.help' } },
              { path: casePath(':number'), element: <Case />, handle: { title: 'help.casesTitle' } },
              { path: '/contact', element: <Contact />, handle: { title: 'contact.title' } },
              { path: '/feedback', element: <Feedback />, handle: { title: 'feedback.title' } },
              { path: '/orders', element: <Orders />, handle: { title: 'account.orders' } },
              { path: orderPath(':id'), element: <Orders />, handle: { title: 'account.orders' } },
              { path: '/settings', element: <Settings />, handle: { title: 'settings.title' } },
              { path: '/settings/account', element: <SettingsDetail section="account" />, handle: { title: 'settings.account.title' } },
              { path: '/settings/display', element: <SettingsDetail section="display" />, handle: { title: 'settings.display.title' } },
              { path: '/settings/theme', element: <SettingsDetail section="theme" />, handle: { title: 'settings.theme.title' } },
              { path: '/settings/privacy', element: <SettingsDetail section="privacy" />, handle: { title: 'settings.privacy.title' } },
              { path: '/settings/devices', element: <SettingsDetail section="devices" />, handle: { title: 'settings.devices.title' } },
              { path: '/family', element: <Family />, handle: { title: 'account.family' } },
              // Bogsiden. Afspilleren åbnes herfra (fase 2), så lyt-links lander her.
              { path: bookPath(':id', 'read'), element: <BookHome />, handle: { immersive: true, title: 'flow.topics.book' } },
              // Læseren: bogen side for side (#65).
              { path: bookPath(':id', 'read', ':page'), element: <Reader />, handle: { immersive: true, title: 'book.reader' } },
              { path: bookPath(':id', 'listen'), element: <ToBookHome /> },
            ],
          },
        ],
      },
    ],
  },
  // Ukendte adresser, også det gamle /library, ender på overblikket.
  { path: '*', element: <Navigate to="/" replace /> },
];

function ToBookHome() {
  const { id = '' } = useParams();
  return <Navigate to={bookPath(id, 'read')} replace />;
}

// En ny side starter altid øverst, også når man kom fra bunden af den forrige
// (fx via menuen på telefonen). Tilbage-knappen finder stedet, man var.
function Root() {
  usePageTitle();
  return (
    <>
      <ScrollRestoration />
      <SkipLink />
      <Outlet />
    </>
  );
}

// Fanens titel følger siden (WCAG 2.4.2): handle.title på den dybeste route,
// der har en, ellers bare Storvify.
function usePageTitle() {
  const { t } = useI18n();
  const title = useMatches()
    .map((match) => (match.handle as { title?: Key } | undefined)?.title)
    .filter(Boolean)
    .pop();
  useEffect(() => {
    document.title = title ? `${t(title)} – Storvify` : 'Storvify';
  }, [title, t]);
}

// Fejlsiden øverst fanger alt, der ikke står i layoutet, også login og bogens trin.
export const router = createBrowserRouter([{ element: <Root />, errorElement: <RouteError />, children: routes }]);
