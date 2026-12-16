import './App.css'
import Pages from "@/pages/index.jsx"
import { lazy, Suspense } from 'react'
import DateIdeasPlanAccess from "@/components/dateideas/DateIdeasPlanAccess.jsx"
import ProfileLaunchFixes from "@/components/profile/ProfileLaunchFixes.jsx"
import LaunchSurfaceCleanup from "@/components/launch/LaunchSurfaceCleanup.jsx"
import AdminFeatureHeaderLock from "@/components/admin/AdminFeatureHeaderLock.jsx"
import AdminEntryTab from "@/components/admin/AdminEntryTab.jsx"
import AdminMfaGate from "@/components/admin/AdminMfaGate.jsx"
import AdminUserModeToggle from "@/components/admin/AdminUserModeToggle.jsx"
import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "sonner"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { BrowserRouter } from "react-router-dom"
import { AuthProvider } from "@/contexts/AuthContext"

const Admin = lazy(() => import('@/pages/Admin.jsx'))
const Analytics = lazy(() => import('@/pages/Analytics.jsx'))
const adminLoading = <div role="status" className="p-8 text-center">Loading…</div>

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      retry: 1,
      staleTime: 5 * 60 * 1000,
      cacheTime: 10 * 60 * 1000,
      refetchInterval: false,
    },
  },
})

function App() {
  const pathname = window.location.pathname.toLowerCase();
  const isAdminRoute = pathname === '/admin' || pathname === '/admin/';
  const isAnalyticsRoute = pathname === '/analytics' || pathname === '/analytics/';

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {isAdminRoute ? (
          <BrowserRouter>
            <AdminMfaGate><Suspense fallback={adminLoading}><Admin /></Suspense></AdminMfaGate>
          </BrowserRouter>
        ) : isAnalyticsRoute ? (
          <BrowserRouter>
            <AdminMfaGate><Suspense fallback={adminLoading}><Analytics /></Suspense></AdminMfaGate>
          </BrowserRouter>
        ) : (
          <>
            <Pages />
            {/* The AI support chat was retired with the other per-use-cost
                AI features (2026-11-25). Support stays available through
                the Suggestions and Contact pages. */}
          </>
        )}
        <AdminEntryTab />
        <AdminUserModeToggle />
        <DateIdeasPlanAccess />
        <ProfileLaunchFixes />
        <LaunchSurfaceCleanup />
        <AdminFeatureHeaderLock />
        <Toaster />
        <SonnerToaster richColors position="top-center" />
      </AuthProvider>
    </QueryClientProvider>
  )
}

export default App
