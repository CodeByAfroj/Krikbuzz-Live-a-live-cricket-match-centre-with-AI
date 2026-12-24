import { Suspense } from "react";
import { Outlet, Route, Routes } from "react-router-dom";

import Navbar from "@/components/layout/Navbar";
import JudgeNotice from "@/features/landing/ui/jsx/JudgeNotice";
import Hero from "@/features/landing/ui/jsx/Hero";
import PopularSeries from "@/features/landing/ui/jsx/PopularSeries";
import LiveMatches from "@/features/landing/ui/jsx/LiveMatches";
import Footer from "@/features/landing/ui/jsx/Footer";

import AuthGuard from "@/features/auth/ui/jsx/AuthGuard";
import Login from "@/features/auth/ui/jsx/Login";
import Signup from "@/features/auth/ui/jsx/Signup";
import VerifyEmail from "@/features/auth/ui/jsx/VerifyEmail";
import ForgotPassword from "@/features/auth/ui/jsx/ForgotPassword";
import ResetPassword from "@/features/auth/ui/jsx/ResetPassword";

import MatchesListPage from "@/features/cricket/ui/jsx/MatchesListPage";
import MatchDetailPage from "@/features/cricket/ui/jsx/MatchDetailPage";
import LiveMatchCentre from "@/features/live/ui/jsx/LiveMatchCentre";
import SeriesListPage from "@/features/cricket/ui/jsx/SeriesListPage";
import SeriesDetailPage from "@/features/cricket/ui/jsx/SeriesDetailPage";
import TeamsListPage from "@/features/cricket/ui/jsx/TeamsListPage";
import TeamDetailPage from "@/features/cricket/ui/jsx/TeamDetailPage";
import PlayersListPage from "@/features/cricket/ui/jsx/PlayersListPage";
import PlayerDetailPage from "@/features/cricket/ui/jsx/PlayerDetailPage";

import DashboardHome from "@/features/dashboard/ui/jsx/DashboardHome";
import AdminMatchesPage from "@/features/dashboard/ui/jsx/AdminMatchesPage";
import AdminMatchesFormPage from "@/features/dashboard/ui/jsx/AdminMatchesFormPage";
import AdminPlayersPage from "@/features/dashboard/ui/jsx/AdminPlayersPage";
import AdminPlayersFormPage from "@/features/dashboard/ui/jsx/AdminPlayersFormPage";
import AdminSeriesPage from "@/features/dashboard/ui/jsx/AdminSeriesPage";
import AdminSeriesFormPage from "@/features/dashboard/ui/jsx/AdminSeriesFormPage";
import AdminTeamsPage from "@/features/dashboard/ui/jsx/AdminTeamsPage";
import AdminTeamsFormPage from "@/features/dashboard/ui/jsx/AdminTeamsFormPage";
import AdminScoringPage from "@/features/dashboard/ui/jsx/AdminScoringPage";
import AdminUsersPage from "@/features/dashboard/ui/jsx/AdminUsersPage";

function HomePage() {
  return (
    <>
      <Navbar />
      <JudgeNotice />
      <Hero />
      <PopularSeries />
      <LiveMatches />
      <Footer />
    </>
  );
}

function AuthLayout() {
  return (
    <AuthGuard>
      <Outlet />
    </AuthGuard>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
      </Route>

      <Route path="/matches" element={<MatchesListPage />} />
      <Route path="/matches/demo" element={<LiveMatchCentre matchId="demo" />} />
      <Route path="/matches/:id" element={<MatchDetailPage />} />
      <Route path="/series" element={<SeriesListPage />} />
      <Route path="/series/:id" element={<SeriesDetailPage />} />
      <Route path="/teams" element={<TeamsListPage />} />
      <Route path="/teams/:id" element={<TeamDetailPage />} />
      <Route path="/players" element={<PlayersListPage />} />
      <Route path="/players/:id" element={<PlayerDetailPage />} />

      <Route path="/dashboard" element={<DashboardHome />} />
      <Route path="/dashboard/matches" element={<AdminMatchesPage />} />
      <Route
        path="/dashboard/matches/add"
        element={
          <Suspense fallback={null}>
            <AdminMatchesFormPage />
          </Suspense>
        }
      />
      <Route path="/dashboard/players" element={<AdminPlayersPage />} />
      <Route
        path="/dashboard/players/add"
        element={
          <Suspense fallback={null}>
            <AdminPlayersFormPage />
          </Suspense>
        }
      />
      <Route path="/dashboard/series" element={<AdminSeriesPage />} />
      <Route
        path="/dashboard/series/add"
        element={
          <Suspense fallback={null}>
            <AdminSeriesFormPage />
          </Suspense>
        }
      />
      <Route path="/dashboard/teams" element={<AdminTeamsPage />} />
      <Route
        path="/dashboard/teams/add"
        element={
          <Suspense fallback={null}>
            <AdminTeamsFormPage />
          </Suspense>
        }
      />
      <Route path="/dashboard/scoring/:matchId" element={<AdminScoringPage />} />
      <Route path="/dashboard/users" element={<AdminUsersPage />} />
    </Routes>
  );
}

