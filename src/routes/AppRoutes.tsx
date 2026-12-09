import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LandingPage } from '../pages/LandingPage';
import { LoginPage } from '../authentication/LoginPage';
import { RegisterPage } from '../authentication/RegisterPage';
import { TrackComplaintPage } from '../pages/TrackComplaintPage';
import { ProtectedRoute } from './ProtectedRoute';
import { LoadingScreen } from '../components/LoadingScreen';

const StudentDashboard = lazy(() =>
  import('../dashboards/student/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const StaffDashboard = lazy(() =>
  import('../dashboards/staff/StaffDashboard').then((m) => ({ default: m.StaffDashboard }))
);
const AdminDashboard = lazy(() =>
  import('../dashboards/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingScreen label="Loading workspace..." />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/track" element={<TrackComplaintPage />} />
        <Route path="/track/:complaintNumber" element={<TrackComplaintPage />} />

        <Route
          path="/student/*"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff/*"
          element={
            <ProtectedRoute allowedRoles={['staff']}>
              <StaffDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
