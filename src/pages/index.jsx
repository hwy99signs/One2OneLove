import { lazy, Suspense, useEffect } from 'react';
import Layout, {useLanguage} from './Layout.jsx';
import {CampaignAccountPage,isCampaignAccountPreview} from '../components/dateideas/CampaignAccountHeader.jsx';
import Home from './Home';
import AdminMfaGate from '@/components/admin/AdminMfaGate.jsx';
import PaidGameSessionGate from '@/components/pricing/PaidGameSessionGate';
import NotFound from './NotFound';
import FeatureUnavailable from './FeatureUnavailable';
import RetiredFeature from './RetiredFeature';
import CoachingConsentGate from '@/components/coaching/CoachingConsentGate.jsx';
import LaunchAccessGate from '@/components/launch/LaunchAccessGate.jsx';
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { trackPageView } from '@/lib/interactionAnalytics';

const PublicCatalog = lazy(() => import('./PublicCatalog'));
const AboutUs = lazy(() => import('./AboutUs'));
const AdminAccess = lazy(() => import('./AdminAccess'));
const Admin = lazy(() => import('./Admin'));
const Analytics = lazy(() => import('./Analytics'));
const MemoryLane = lazy(() => import('./MemoryLane'));
const LoveNotes = lazy(() => import('./LoveNotes'));
const CoupleSupport = lazy(() => import('./CoupleSupport'));
const LoveLanguageQuiz = lazy(() => import('./LoveLanguageQuiz'));
const DateIdeas = lazy(() => import('./DateIdeas'));
const PodcastsSupport = lazy(() => import('./PodcastsSupport'));
const ArticlesSupport = lazy(() => import('./ArticlesSupport'));
const RelationshipQuizzes = lazy(() => import('./RelationshipQuizzes'));
const AnniversaryTracker = lazy(() => import('./AnniversaryTracker'));
const RelationshipMilestones = lazy(() => import('./RelationshipMilestones'));
const RelationshipGoals = lazy(() => import('./RelationshipGoals'));
const CommunicationPractice = lazy(() => import('./CommunicationPractice'));
const CoupleActivities = lazy(() => import('./CoupleActivities'));
const CooperativeGames = lazy(() => import('./CooperativeGames'));
const Pests = lazy(() => import('./Pests'));
const PoolPingPong = lazy(() => import('./PoolPingPong'));
const IThoughtSo = lazy(() => import('./IThoughtSo'));
const Scrabluko = lazy(() => import('./Scrabluko'));
const WhatShouldTheyDo = lazy(() => import('./WhatShouldTheyDo'));
const WorldWhatSayYou = lazy(() => import('./WorldWhatSayYou'));
const GlobalWhatShouldTheyDoPreview = lazy(() => import('@/features/whatShouldTheyDo/WhatShouldTheyDoGame'));
const ScratchGame = lazy(() => import('./ScratchGame'));
const LikeMinded = lazy(() => import('./LikeMinded'));
const SharedJournals = lazy(() => import('./SharedJournals'));
const CouplesCalendar = lazy(() => import('./CouplesCalendar'));
const LGBTQSupport = lazy(() => import('./LGBTQSupport'));
const HelpCenter = lazy(() => import('./HelpCenter'));
const ContactUs = lazy(() => import('./ContactUs'));
const PrivacyPolicy = lazy(() => import('./PrivacyPolicy'));
const TermsOfService = lazy(() => import('./TermsOfService'));
const Reviews = lazy(() => import('./Reviews'));
const Suggestions = lazy(() => import('./Suggestions'));
const Chat = lazy(() => import('./Chat'));
const Amora = lazy(() => import('./Amora'));
const TokenSystemDashboard = lazy(() => import('./TokenSystemDashboard'));
const Professionals = lazy(() => import('./Professionals'));
const FeaturePricing = lazy(() => import('./FeaturePricing'));
const ExternalMyMatchIQRedirect = lazy(() => import('./ExternalMyMatchIQRedirect'));
const O2OLStudio = lazy(() => import('./O2OLStudio'));
const O2OLStudioEpisodes = lazy(() => import('./O2OLStudioEpisodes'));
const TikTokPost = lazy(() => import('./TikTokPost'));

const PAGES = {
  Home, PublicCatalog, AboutUs, AdminAccess, Admin, Analytics, TokenSystemDashboard, Amora, MemoryLane, LoveNotes, CoupleSupport,
  LoveLanguageQuiz, DateIdeas, PodcastsSupport, ArticlesSupport, RelationshipQuizzes,
  AnniversaryTracker, RelationshipMilestones, RelationshipGoals,
  CommunicationPractice, CoupleActivities, CooperativeGames, Pests, PoolPingPong, IThoughtSo, Scrabluko, WhatShouldTheyDo, WorldWhatSayYou, ScratchGame, LikeMinded, SharedJournals,
  CouplesCalendar, LGBTQSupport, HelpCenter, ContactUs, PrivacyPolicy, TermsOfService, Reviews,
  Suggestions, Chat,
  Professionals, FeaturePricing, O2OLStudio, Episodes: O2OLStudioEpisodes,
};

function _getCurrentPage(url) {
  if (url.endsWith('/')) url = url.slice(0, -1);
  let urlLastPart = url.split('/').pop();
  if (urlLastPart.includes('?')) urlLastPart = urlLastPart.split('?')[0];
  const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
  return pageName || 'Home';
}

// Retired account/payment features remain retired. These aliases only
// resolve existing public pages and preserve shared query/hash values.
function PublicAlias({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}

// Alpha-Numeric lives on its own game host (the games hub links there
// directly). The legacy /AlphaNumericGame and /alpha-numeric addresses
// land on that same host instead of "Page Not Found".
const ALPHA_NUMERIC_GAME_URL = 'https://alpha-numeric.hwy99signs.workers.dev/';
function AlphaNumericRedirect() {
  useEffect(() => { window.location.replace(ALPHA_NUMERIC_GAME_URL); }, []);
  return (
    <main className="min-h-[60vh] grid place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold">Opening Alpha-Numeric</h1>
        <p className="mt-3"><a href={ALPHA_NUMERIC_GAME_URL} className="underline font-semibold">Continue to Alpha-Numeric</a></p>
      </div>
    </main>
  );
}

function AccountEntry({signup=false}) {
  const {currentLanguage}=useLanguage();
  return isCampaignAccountPreview()?<CampaignAccountPage language={currentLanguage} signup={signup}/>:<RetiredFeature variant="accounts"/>;
}

function PagesContent() {
  const location = useLocation();
  const currentPage = _getCurrentPage(location.pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname]);

  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  // Keep the browser tab title on the current page. Fresh loads get their
  // title from the server, but in-app navigation must not leave the previous
  // page's title behind (e.g. the Studio title staying on Home).
  useEffect(() => {
    const path = location.pathname.toLowerCase();
    let title = 'One 2 One Love';
    if (path === '/' || path === '/home') title = 'One2OneLove';
    else if (path.startsWith('/o2olstudio') || path.startsWith('/studio')) title = 'O2OL Studio Show | One2OneLove';
    else if (path.startsWith('/lovenotes')) title = 'Love Notes | One2OneLove';
    else if (path.startsWith('/dateideas')) title = 'Date Ideas | One2OneLove';
    else if (path.startsWith('/podcasts')) title = 'Podcasts | One2OneLove';
    else if (path.startsWith('/professionals')) title = 'Therapists & Professionals | One2OneLove';
    else if (path.startsWith('/termsofservice') || path.startsWith('/terms')) title = 'Terms of Service | One2OneLove';
    else if (path.startsWith('/privacypolicy') || path.startsWith('/privacy')) title = 'Privacy Policy | One2OneLove';
    else if (path.startsWith('/helpcenter') || path.startsWith('/help')) title = 'Help Center | One2OneLove';
    else if (path.startsWith('/signup')) title = 'Sign Up | One2OneLove';
    else if (path.startsWith('/amora')) title = 'Amora | One2OneLove';
    else if (path.startsWith('/aicontentcreator')) title = 'AI Content Creator | One2OneLove';
    else if (path.startsWith('/cooperativegames')) title = 'Games | One2OneLove';
    else if (path.startsWith('/whatshouldtheydo')) title = 'What Should They Do? | One2OneLove';
    else if (path.startsWith('/worldwhatsayyou')) title = 'World What Say You | One2OneLove';
    else if (path.startsWith('/scrabluko')) title = 'Scrabluko | One2OneLove';
    else if (path.startsWith('/scratchgame') || path.startsWith('/scratch')) title = 'Scratch Game | One2OneLove';
    else if (path.startsWith('/pests')) title = "Pest's | One2OneLove";
    else if (path.startsWith('/poolpingpong')) title = 'Pool Ping Pong | One2OneLove';
    else if (path.startsWith('/ithoughtso')) title = 'I Thought So! | One2OneLove';
    else if (path.startsWith('/games')) title = 'Games | One2OneLove';
    else if (path.startsWith('/featurepricing') || path.startsWith('/featurelist')) title = 'Feature List | One2OneLove';
    else if (path.startsWith('/reviews')) title = 'Reviews | One2OneLove';
    else if (path.startsWith('/chat') || path.startsWith('/communit')) title = 'Chat Rooms | One2OneLove';
    else if (path.startsWith('/likeminded')) title = 'Like Minded | One2OneLove';
    else if (path.startsWith('/memorylane') || path.startsWith('/memories')) title = 'Memory Lane | One2OneLove';
    else if (path.startsWith('/aboutus') || path.startsWith('/about')) title = 'About Us | One2OneLove';
    else if (path.startsWith('/catalog')) title = 'Catalog | One2OneLove';
    else if (path.startsWith('/contactus') || path.startsWith('/contact')) title = 'Contact Us | One2OneLove';
    else if (path.startsWith('/suggestions')) title = 'Suggestions | One2OneLove';
    else if (path.startsWith('/articles')) title = 'Articles & Support | One2OneLove';
    else if (path.startsWith('/counseling')) title = 'Counseling Support | One2OneLove';
    else if (path.startsWith('/couplesupport') || path.startsWith('/couplesupport')) title = 'Couple Support | One2OneLove';
    else if (path.startsWith('/coupleactivities')) title = 'Couple Activities | One2OneLove';
    else if (path.startsWith('/relationshipquizzes')) title = 'Relationship Quizzes | One2OneLove';
    else if (path.startsWith('/anniversarytracker')) title = 'Anniversary Tracker | One2OneLove';
    else if (path.startsWith('/communicationpractice')) title = 'Communication Practice | One2OneLove';
    else if (path.startsWith('/relationshipmilestones')) title = 'Relationship Milestones | One2OneLove';
    else if (path.startsWith('/relationshipgoals')) title = 'Relationship Goals | One2OneLove';
    else if (path.startsWith('/sharedjournals')) title = 'Shared Journals | One2OneLove';
    else if (path.startsWith('/couplescalendar')) title = 'Couples Calendar | One2OneLove';
    else if (path.startsWith('/lgbtq')) title = 'LGBTQ Support | One2OneLove';
    else if (path.startsWith('/lovelanguagequiz')) title = 'Love Language Quiz | One2OneLove';
    document.title = title;
  }, [location.pathname]);

  return (
    <Layout currentPageName={currentPage}>
      <LaunchAccessGate pathname={location.pathname}>
        <Suspense fallback={<div role="status" className="min-h-[40vh] grid place-items-center text-slate-700">Loading…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/Home" element={<Home />} />
          <Route path="/Catalog" element={<PublicCatalog />} />
          <Route path="/AboutUs" element={<AboutUs />} />
          <Route path="/About" element={<AboutUs />} />
          {/* Member system disabled (owner ruling, 2026-11-25): there are
              no members in the 100% free platform. Sign-in, sign-up,
              profile, invite and other account surfaces land on the
              accounts-off notice — the pages and systems stay in the
              codebase, switched off, for future re-activation. */}
          <Route path="/SignIn" element={<AccountEntry />} />
          <Route path="/login" element={<AccountEntry />} />
          <Route path="/SignUp" element={<AccountEntry signup />} />
          <Route path="/signup" element={<AccountEntry signup />} />
          <Route path="/AdminAccess" element={<AdminAccess />} />
          <Route path="/Admin" element={<AdminMfaGate><Admin /></AdminMfaGate>} />
          <Route path="/Analytics" element={<AdminMfaGate><Analytics /></AdminMfaGate>} />
          <Route path="/TokenSystemDashboard" element={<AdminMfaGate><TokenSystemDashboard /></AdminMfaGate>} />
          <Route path="/MemoryLane" element={<MemoryLane />} />
          <Route path="/Memories" element={<MemoryLane />} />
          <Route path="/LoveNotes" element={<LoveNotes />} />
          <Route path="/SendCredits" element={<Navigate to="/LoveNotes" replace />} />
          <Route path="/CoupleSupport" element={<CoupleSupport />} />
          <Route path="/LoveLanguageQuiz" element={<LoveLanguageQuiz />} />
          <Route path="/DateIdeas" element={<DateIdeas />} />
          <Route path="/Profile" element={<RetiredFeature variant="accounts" />} />
          <Route path="/Invite" element={<RetiredFeature variant="accounts" />} />
          <Route path="/i/:code" element={<RetiredFeature variant="accounts" />} />
          <Route path="/PodcastsSupport" element={<PodcastsSupport />} />
          <Route path="/Podcasts" element={<PodcastsSupport />} />
          <Route path="/Podcast" element={<PodcastsSupport />} />
          <Route path="/ArticlesSupport" element={<ArticlesSupport />} />
          <Route path="/RelationshipQuizzes" element={<RelationshipQuizzes />} />
          <Route path="/AnniversaryTracker" element={<AnniversaryTracker />} />
          <Route path="/ForgotPassword" element={<RetiredFeature variant="accounts" />} />
          <Route path="/Dashboard" element={<RetiredFeature variant="accounts" />} />
          <Route path="/Community" element={<Chat />} />
          <Route path="/Communities" element={<Chat />} />
          <Route path="/RelationshipMilestones" element={<RelationshipMilestones />} />
          <Route path="/RelationshipGoals" element={<RelationshipGoals />} />
          <Route path="/CommunicationPractice" element={<CommunicationPractice />} />
          <Route path="/CouplesProfile" element={<RetiredFeature variant="accounts" />} />
          <Route path="/CoupleActivities" element={<CoupleActivities />} />
          <Route path="/CooperativeGames" element={<CooperativeGames />} />
          <Route path="/Pests" element={<PaidGameSessionGate image="/game-cards/card-pests.jpg" backdrop="#0b2e1d" game="pests" title="PEST'S"><Pests /></PaidGameSessionGate>} />
          <Route path="/PoolPingPong" element={<PaidGameSessionGate image="/game-cards/card-pool-ping-pong.jpg" backdrop="#0d3b2a" game="pool_ping_pong" title="Pool Ping Pong"><PoolPingPong /></PaidGameSessionGate>} />
          <Route path="/IThoughtSo" element={<PaidGameSessionGate image="/game-cards/card-i-thought-so.jpg" backdrop="#3a2a05" game="i_thought_so" title="I Thought So!"><IThoughtSo /></PaidGameSessionGate>} />
          <Route path="/Scrabluko" element={<PaidGameSessionGate image="/game-cards/card-scrabluko.jpg" backdrop="#0a1f44" game="scrabluko" title="Scrabluko"><Scrabluko /></PaidGameSessionGate>} />
          <Route path="/WhatShouldTheyDoGlobalPreview" element={<GlobalWhatShouldTheyDoPreview onExit={() => window.location.assign("/CooperativeGames")} />} />
          <Route path="/WhatShouldTheyDo" element={<PaidGameSessionGate image="/game-cards/card-what-should.jpg" backdrop="#2e1020" game="what_should_they_do" title="What Should They Do?"><WhatShouldTheyDo /></PaidGameSessionGate>} />
          <Route path="/WorldWhatSayYou" element={<PaidGameSessionGate image="/game-cards/card-world-what-say-you.jpg" backdrop="#081a3d" game="world_what_say_you" title="World What Say You"><WorldWhatSayYou /></PaidGameSessionGate>} />
          <Route path="/Games" element={<PaidGameSessionGate image="/game-cards/card-what-should.jpg" backdrop="#2e1020" game="what_should_they_do" title="What Should They Do?"><WhatShouldTheyDo /></PaidGameSessionGate>} />
          <Route path="/ScratchGame" element={<ScratchGame />} />
          <Route path="/LikeMinded" element={<LikeMinded />} />
          <Route path="/SharedJournals" element={<SharedJournals />} />
          <Route path="/CouplesDashboard" element={<RetiredFeature variant="accounts" />} />
          <Route path="/CouplesCalendar" element={<CouplesCalendar />} />
          <Route path="/LGBTQSupport" element={<LGBTQSupport />} />
          <Route path="/FeatureList" element={<PublicAlias to="/FeaturePricing" />} />
          <Route path="/faq" element={<PublicAlias to="/HelpCenter" />} />
          <Route path="/Help" element={<PublicAlias to="/HelpCenter" />} />
          <Route path="/Contact" element={<PublicAlias to="/ContactUs" />} />
          <Route path="/Scratch" element={<PublicAlias to="/ScratchGame" />} />
          <Route path="/HelpCenter" element={<HelpCenter />} />
          <Route path="/ContactUs" element={<ContactUs />} />
          <Route path="/PrivacyPolicy" element={<PrivacyPolicy />} />
          <Route path="/TermsOfService" element={<TermsOfService />} />
          <Route path="/Reviews" element={<Reviews />} />
          <Route path="/LeaveReview" element={<RetiredFeature variant="accounts" />} />
          <Route path="/Suggestions" element={<Suggestions />} />
          <Route path="/Chat" element={<Chat />} />
          <Route path="/ChatRooms" element={<Chat />} />
          <Route path="/ChatRoom" element={<Chat />} />
          <Route path="/PaymentSuccess" element={<Navigate to="/Home" replace />} />
          <Route path="/payment-success" element={<Navigate to="/Home" replace />} />
          <Route path="/Tokens" element={<Navigate to="/FeaturePricing" replace />} />
          <Route path="/Amora" element={<CoachingConsentGate source="amora" exitTo="/Home"><Amora /></CoachingConsentGate>} />
          <Route path="/Subscription" element={<Navigate to="/FeaturePricing" replace />} />
          <Route path="/MyMatchIQ/Subscription" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/VerifyPhone" element={<Navigate to="/Home" replace />} />
          <Route path="/Professionals" element={<Professionals />} />
          <Route path="/ProfessionalSignup" element={<RetiredFeature variant="accounts" />} />
          <Route path="/TherapistSignup" element={<RetiredFeature variant="accounts" />} />
          <Route path="/InfluencerSignup" element={<RetiredFeature variant="accounts" />} />
          <Route path="/O2OLStudio" element={<O2OLStudio />} />
          <Route path="/OnAir" element={<O2OLStudio />} />
          <Route path="/O2OLStudio/Episodes" element={<O2OLStudioEpisodes />} />
          <Route path="/TikTokPost" element={<TikTokPost />} />
          <Route path="/MyMatchIQ" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/Meet" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/Assessment" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/Passport" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/Bianca" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/Credits" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/Credit" element={<Navigate to="/FeaturePricing" replace />} />
          <Route path="/FeaturePricing" element={<FeaturePricing />} />
          <Route path="/pricing" element={<FeaturePricing />} />
          <Route path="/MyMatchIQ/Actions" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/Dashboard" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/Invite" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/SignIn" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/SignUp" element={<ExternalMyMatchIQRedirect />} />
          <Route path="/MyMatchIQ/*" element={<ExternalMyMatchIQRedirect />} />

          {/* Legacy game addresses (owner order 2027-01-02): the old
              *Game and kebab-case game addresses shared outside the site
              cold-loaded "Page Not Found". Each one now routes to its
              working game page so no visitor ever lands on the not-found
              page from a game link. */}
          <Route path="/LikeMindedGame" element={<PublicAlias to="/LikeMinded" />} />
          <Route path="/ScrablukoGame" element={<PublicAlias to="/Scrabluko" />} />
          <Route path="/AlphaNumericGame" element={<AlphaNumericRedirect />} />
          <Route path="/WhatShouldTheyDoGame" element={<PublicAlias to="/WhatShouldTheyDo" />} />
          <Route path="/WorldWhatSayYouGame" element={<PublicAlias to="/WorldWhatSayYou" />} />
          <Route path="/IThoughtSoGame" element={<PublicAlias to="/IThoughtSo" />} />
          <Route path="/PestsGame" element={<PublicAlias to="/Pests" />} />
          <Route path="/PoolPingPongGame" element={<PublicAlias to="/PoolPingPong" />} />
          <Route path="/what-should-they-do" element={<PublicAlias to="/WhatShouldTheyDo" />} />
          <Route path="/world-what-say-you" element={<PublicAlias to="/WorldWhatSayYou" />} />
          <Route path="/i-thought-so" element={<PublicAlias to="/IThoughtSo" />} />
          <Route path="/alpha-numeric" element={<AlphaNumericRedirect />} />
          <Route path="/pool-ping-pong" element={<PublicAlias to="/PoolPingPong" />} />
          <Route path="/scratch-game" element={<PublicAlias to="/ScratchGame" />} />
          <Route path="/like-minded" element={<PublicAlias to="/LikeMinded" />} />

          {/* Launch-deferred surfaces stay preserved in source but are not customer-facing. */}
          <Route path="/CounselingSupport" element={<FeatureUnavailable feature="Counseling Support" />} />
          <Route path="/InfluencersSupport" element={<FeatureUnavailable feature="Influencer Support" />} />
          <Route path="/AIContentCreator" element={<RetiredFeature feature="AI Content Creator" />} />
          <Route path="/RelationshipCoach" element={<Navigate to="/Amora" replace />} />
          <Route path="/Meditation" element={<FeatureUnavailable feature="Meditation" />} />
          <Route path="/Developer" element={<FeatureUnavailable feature="Developer" />} />
          <Route path="/Leaderboard" element={<FeatureUnavailable feature="Leaderboard" />} />
          <Route path="/Achievements" element={<FeatureUnavailable feature="Achievements" />} />
          <Route path="/PremiumFeatures" element={<Navigate to="/FeaturePricing" replace />} />
          <Route path="/FindFriends" element={<RetiredFeature variant="accounts" />} />
          <Route path="/FriendRequests" element={<RetiredFeature variant="accounts" />} />
          <Route path="/Blog" element={<Navigate to="/ArticlesSupport" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </LaunchAccessGate>
    </Layout>
  );
}

export default function Pages() {
  return <Router><PagesContent /></Router>;
}
