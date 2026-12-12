import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { ToastContainer } from './components/common/Toast';

// Public Pages
import { ExplorePage } from './pages/public/ExplorePage';
import { InstituteDetailPage } from './pages/public/InstituteDetailPage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { InstituteRegisterPage } from './pages/public/InstituteRegisterPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/public/ResetPasswordPage';

// Student Pages
import { StudentDashboard } from './pages/student/StudentDashboard';
import { ShortlistPage } from './pages/student/ShortlistPage';
import { ComparePage } from './pages/student/ComparePage';
import { StudentReviewsPage } from './pages/student/StudentReviewsPage';
import { StudentProfilePage } from './pages/student/StudentProfilePage';

// Institute Pages
import { InstituteDashboard } from './pages/institute/InstituteDashboard';
import { InstituteVerificationPage } from './pages/institute/InstituteVerificationPage';
import { InstituteProfileManager } from './pages/institute/InstituteProfileManager';
import { AssociationManagerPage } from './pages/institute/AssociationManagerPage';
import { InstituteReviewsPage } from './pages/institute/InstituteReviewsPage';
import { InstituteSettingsPage } from './pages/institute/InstituteSettingsPage';

const LandingPage = lazy(() => import('./pages/public/LandingPage').then(module => ({ default: module.LandingPage })));

const ProtectedRoute: React.FC<{ children: React.ReactNode; required: 'student' | 'institute' }> = ({ children, required }) => {
  const { role, loading, sessionError } = useAuth();
  const { pathname, search } = useLocation();
  if (loading) return <p className="p-8 text-center" role="status">Checking session…</p>;
  if (sessionError) return <div className="p-8 text-center" role="alert">
    <p>{sessionError}</p>
    <button className="text-[#075E54] underline mt-2" onClick={() => window.location.reload()}>Retry</button>
  </div>;
  if (role === 'visitor') return <Navigate to="/login" state={{ next: pathname + search, role: required }} replace />;
  if (role !== required) return <Navigate to={`/${role}/dashboard`} replace />;
  return <>{children}</>;
};

const StudentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  <ProtectedRoute required="student">{children}</ProtectedRoute>;
const InstituteRoute: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  <ProtectedRoute required="institute">{children}</ProtectedRoute>;

export function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <Router>
          <div className="flex flex-col min-h-screen bg-[#fafaf7] text-[#0f1a0f] font-sans selection:bg-[#25D366]/25 selection:text-[#075E54]">
            <Navbar />
            <main className="flex-1">
              <Routes>
                {/* PUBLIC ROUTES */}
                <Route path="/" element={<Suspense fallback={<p className="p-8 text-center" role="status">Loading EduMatch…</p>}><LandingPage /></Suspense>} />
                <Route path="/explore" element={<StudentRoute><ExplorePage /></StudentRoute>} />
                <Route path="/institutes/:id" element={<StudentRoute><InstituteDetailPage /></StudentRoute>} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/institute/register" element={<InstituteRegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* STUDENT PROTECTED ROUTES */}
                <Route
                  path="/student/dashboard"
                  element={
                    <StudentRoute>
                      <StudentDashboard />
                    </StudentRoute>
                  }
                />
                <Route
                  path="/student/shortlist"
                  element={
                    <StudentRoute>
                      <ShortlistPage />
                    </StudentRoute>
                  }
                />
                <Route path="/student/compare" element={<StudentRoute><ComparePage /></StudentRoute>} />
                <Route
                  path="/student/reviews"
                  element={
                    <StudentRoute>
                      <StudentReviewsPage />
                    </StudentRoute>
                  }
                />
                <Route
                  path="/student/profile"
                  element={
                    <StudentRoute>
                      <StudentProfilePage />
                    </StudentRoute>
                  }
                />

                {/* INSTITUTE PROTECTED ROUTES */}
                <Route
                  path="/institute/dashboard"
                  element={
                    <InstituteRoute>
                      <InstituteDashboard />
                    </InstituteRoute>
                  }
                />
                <Route
                  path="/institute/verification"
                  element={
                    <InstituteRoute>
                      <InstituteVerificationPage />
                    </InstituteRoute>
                  }
                />
                <Route
                  path="/institute/profile"
                  element={
                    <InstituteRoute>
                      <InstituteProfileManager />
                    </InstituteRoute>
                  }
                />
                <Route
                  path="/institute/students"
                  element={
                    <InstituteRoute>
                      <AssociationManagerPage />
                    </InstituteRoute>
                  }
                />
                <Route
                  path="/institute/reviews"
                  element={
                    <InstituteRoute>
                      <InstituteReviewsPage />
                    </InstituteRoute>
                  }
                />
                <Route
                  path="/institute/settings"
                  element={
                    <InstituteRoute>
                      <InstituteSettingsPage />
                    </InstituteRoute>
                  }
                />

                {/* FALLBACK */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
            <ToastContainer />
          </div>
        </Router>
      </AppProvider>
    </AuthProvider>
  );
}

export default App;
