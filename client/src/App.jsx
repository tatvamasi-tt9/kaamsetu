import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import AppShell, { LanguageToggle } from './components/AppShell';
import { Logo, Spinner } from './components/ui';
import { useAuth } from './context/AuthContext';
import { homeFor } from './pages/Login';
import Landing from './pages/Landing';
import Login from './pages/Login';

const Book = lazy(() => import('./pages/customer/Book'));
const CustomerOnboarding = lazy(() => import('./pages/customer/Onboarding'));
const Trip = lazy(() => import('./pages/customer/Trip'));
const Activity = lazy(() => import('./pages/customer/Activity'));
const CustomerSettings = lazy(() => import('./pages/customer/Settings'));
const Account = lazy(() => import('./pages/Account'));
const WorkerLayout = lazy(() => import('./pages/worker/WorkerLayout'));
const WorkerHome = lazy(() => import('./pages/worker/Home'));
const WorkerJobs = lazy(() => import('./pages/worker/Jobs'));
const Earnings = lazy(() => import('./pages/worker/Earnings'));
const WorkerSubscription = lazy(() => import('./pages/worker/Subscription'));
const Onboarding = lazy(() => import('./pages/worker/Onboarding'));

export function FullScreenLoader() {
  return (
    <div className="grid h-dvh place-items-center bg-paper"><div className="flex flex-col items-center gap-4"><Logo size={44} /><Spinner size={26} className="text-brand-600" /></div></div>
  );
}

function RequireRole({ role }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />;
  if (role === 'customer' && !user.profileCompleted && location.pathname !== '/onboarding') return <Navigate to="/onboarding" replace />;
  if (role === 'customer' && user.profileCompleted && location.pathname === '/onboarding') return <Navigate to="/home" replace />;
  if (role === 'worker' && !user.profileCompleted && location.pathname !== '/worker/onboarding') return <Navigate to="/worker/onboarding" replace />;
  if (role === 'worker' && user.profileCompleted && location.pathname === '/worker/onboarding') return <Navigate to="/worker" replace />;
  return <Outlet />;
}

const CUSTOMER_TABS = [
  { to: '/home', label: 'Book', icon: 'home', end: true },
  { to: '/home/activity', label: 'Activity', icon: 'receipt' },
  { to: '/home/profile', label: 'Profile', icon: 'user' },
];

function CustomerLayout() {
  return <AppShell tabs={CUSTOMER_TABS} home="/home" right={<LanguageToggle />}><Outlet /></AppShell>;
}

export default function App() {
  const { isLoading } = useAuth();
  if (isLoading) return <FullScreenLoader />;
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />

        <Route element={<RequireRole role="customer" />}>
          <Route path="/onboarding" element={<CustomerOnboarding />} />
          <Route path="/home" element={<CustomerLayout />}>
            <Route index element={<Book />} />
            <Route path="trip/:jobId" element={<Trip />} />
            <Route path="activity" element={<Activity />} />
            <Route path="profile" element={<Account />} />
            <Route path="settings" element={<CustomerSettings />} />
          </Route>
        </Route>

        <Route element={<RequireRole role="worker" />}>
          <Route path="/worker/onboarding" element={<Onboarding />} />
          <Route path="/worker" element={<WorkerLayout />}>
            <Route index element={<WorkerHome />} />
            <Route path="jobs" element={<WorkerJobs />} />
            <Route path="earnings" element={<Earnings />} />
            <Route path="subscription" element={<WorkerSubscription />} />
            <Route path="profile" element={<Account />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
