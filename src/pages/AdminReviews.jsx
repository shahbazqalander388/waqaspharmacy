import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  LogOut,
  Heart,
  MessageSquare,
  Trash2,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Search,
  Star,
  ArrowLeft,
  Send,
  X,
} from 'lucide-react';
import DynamicStarBar from '../components/common/DynamicStarBar';
import {
  buildApiUrl,
  formatReviewDate,
  getFriendlyErrorMessage,
  getInitials,
  parseJsonResponse,
} from '../utils/reviewsApi';

const ADMIN_TOKEN_KEY = 'waqas_admin_token';

const AdminReviews = () => {
  const [token, setToken] = useState(() => localStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [adminEmail, setAdminEmail] = useState('');
  const [isCheckingSession, setIsCheckingSession] = useState(() =>
    Boolean(localStorage.getItem(ADMIN_TOKEN_KEY))
  );

  // Login Form State
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Dashboard Data State
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({
    averageRating: 0,
    totalReviews: 0,
    likedCount: 0,
    repliedCount: 0,
  });
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [actionFeedback, setActionFeedback] = useState('');

  // Filters & Inline Moderation State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'unreplied' | 'liked' | 'replied'
  const [likingId, setLikingId] = useState('');
  const [replyingId, setReplyingId] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const [savingReplyId, setSavingReplyId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const clearSession = useCallback(() => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    setToken('');
    setAdminEmail('');
    setReviews([]);
  }, []);

  const recomputeStats = useCallback((list) => {
    const totalReviews = list.length;
    const sum = list.reduce((acc, item) => acc + Number(item.rating || 0), 0);
    const averageRating = totalReviews ? Number((sum / totalReviews).toFixed(1)) : 0;
    const likedCount = list.filter((item) => Boolean(item.isLiked)).length;
    const repliedCount = list.filter((item) => Boolean(item.adminReply?.text)).length;

    setStats({ averageRating, totalReviews, likedCount, repliedCount });
  }, []);

  const fetchAdminReviews = useCallback(
    async (activeToken) => {
      if (!activeToken) return;
      setIsLoadingReviews(true);
      setDashboardError('');

      try {
        const response = await fetch(buildApiUrl('/api/admin/reviews'), {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
        });

        const data = await parseJsonResponse(response, 'Unable to load reviews.');
        const list = Array.isArray(data.reviews) ? data.reviews : [];
        setReviews(list);
        setStats({
          averageRating: Number(data.averageRating || 0),
          totalReviews: Number(data.totalReviews || list.length),
          likedCount: Number(data.likedCount ?? list.filter((r) => r.isLiked).length),
          repliedCount: Number(
            data.repliedCount ?? list.filter((r) => Boolean(r.adminReply?.text)).length
          ),
        });
      } catch (error) {
        if (error?.status === 401) {
          clearSession();
          setLoginError('Your admin session expired. Please sign in again.');
          return;
        }
        setDashboardError(
          getFriendlyErrorMessage(error, 'Failed to fetch admin reviews.')
        );
      } finally {
        setIsLoadingReviews(false);
      }
    },
    [clearSession]
  );

  useEffect(() => {
    if (!token) {
      setIsCheckingSession(false);
      return;
    }

    let cancelled = false;
    const verify = async () => {
      try {
        const response = await fetch(buildApiUrl('/api/admin/verify'), {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await parseJsonResponse(response, 'Session expired.');
        if (cancelled) return;
        setAdminEmail(data?.admin?.email || '');
        setIsCheckingSession(false);
        fetchAdminReviews(token);
      } catch {
        if (cancelled) return;
        clearSession();
        setIsCheckingSession(false);
      }
    };

    verify();
    return () => {
      cancelled = true;
    };
  }, [token, clearSession, fetchAdminReviews]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');

    if (!emailInput.trim() || !passwordInput) {
      setLoginError('Please enter both your admin email and password.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const response = await fetch(buildApiUrl('/api/admin/login'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });

      const data = await parseJsonResponse(response, 'Login failed.');
      if (!data?.token) {
        throw new Error('Authentication token missing in server response.');
      }

      localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      setToken(data.token);
      setAdminEmail(data?.admin?.email || emailInput.trim());
      setPasswordInput('');
      setActionFeedback('');
    } catch (error) {
      setLoginError(getFriendlyErrorMessage(error, 'Invalid email or password.'));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleToggleLike = async (reviewId) => {
    setLikingId(reviewId);
    setDashboardError('');
    setActionFeedback('');

    try {
      const response = await fetch(buildApiUrl(`/api/admin/reviews/${reviewId}/like`), {
        method: 'PATCH',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await parseJsonResponse(response, 'Could not update like status.');

      if (data?.review) {
        setReviews((prev) => {
          const next = prev.map((item) => (item._id === reviewId ? data.review : item));
          recomputeStats(next);
          return next;
        });
        setActionFeedback(data.message || 'Review like updated.');
      }
    } catch (error) {
      if (error?.status === 401) {
        clearSession();
        return;
      }
      setDashboardError(getFriendlyErrorMessage(error, 'Failed to like review.'));
    } finally {
      setLikingId('');
    }
  };

  const openReplyEditor = (review) => {
    setReplyingId(review._id);
    setReplyDraft(review.adminReply?.text || '');
    setConfirmDeleteId('');
    setDashboardError('');
    setActionFeedback('');
  };

  const handleSaveReply = async (reviewId, textValue) => {
    setSavingReplyId(reviewId);
    setDashboardError('');
    setActionFeedback('');

    try {
      const response = await fetch(buildApiUrl(`/api/admin/reviews/${reviewId}/reply`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reply: textValue }),
      });

      const data = await parseJsonResponse(response, 'Could not save reply.');
      if (data?.review) {
        setReviews((prev) => {
          const next = prev.map((item) => (item._id === reviewId ? data.review : item));
          recomputeStats(next);
          return next;
        });
        setReplyingId('');
        setReplyDraft('');
        setActionFeedback(data.message || 'Reply updated.');
      }
    } catch (error) {
      if (error?.status === 401) {
        clearSession();
        return;
      }
      setDashboardError(getFriendlyErrorMessage(error, 'Failed to save reply.'));
    } finally {
      setSavingReplyId('');
    }
  };

  const handleDeleteReview = async (reviewId) => {
    setDeletingId(reviewId);
    setDashboardError('');
    setActionFeedback('');

    try {
      const response = await fetch(buildApiUrl(`/api/admin/reviews/${reviewId}`), {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await parseJsonResponse(response, 'Could not delete review.');

      setReviews((prev) => {
        const next = prev.filter((item) => item._id !== reviewId);
        recomputeStats(next);
        return next;
      });
      setConfirmDeleteId('');
      setActionFeedback(data?.message || 'Review deleted.');
    } catch (error) {
      if (error?.status === 401) {
        clearSession();
        return;
      }
      setDashboardError(getFriendlyErrorMessage(error, 'Failed to delete review.'));
    } finally {
      setDeletingId('');
    }
  };

  const filteredReviews = reviews.filter((review) => {
    const matchesSearch =
      !searchQuery.trim() ||
      review.name?.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      review.comment?.toLowerCase().includes(searchQuery.trim().toLowerCase());

    if (!matchesSearch) return false;
    if (filterMode === 'liked') return Boolean(review.isLiked);
    if (filterMode === 'replied') return Boolean(review.adminReply?.text);
    if (filterMode === 'unreplied') return !review.adminReply?.text;
    return true;
  });

  return (
    <div className="min-h-[75vh] bg-slate-50 py-10 sm:py-14">
      <Helmet>
        <title>Admin Reviews Panel | Waqas Pharmacy</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {isCheckingSession ? (
          <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200/80 p-10 text-center space-y-3 shadow-xs">
            <Loader2 className="w-8 h-8 animate-spin text-[#0F766E] mx-auto" />
            <p className="text-sm font-semibold text-[#64748B]">Verifying admin session...</p>
          </div>
        ) : !token ? (
          /* Admin Login Card */
          <div className="max-w-md mx-auto">
            <div className="mb-5">
              <Link
                to="/"
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0F766E] hover:text-[#115E59]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Website</span>
              </Link>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-md p-7 sm:p-9">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-12 h-12 rounded-2xl bg-[#ECFEFF] text-[#0F766E] border border-teal-100 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-[#0F172A]">Admin Panel</h1>
                  <p className="text-xs sm:text-sm text-[#64748B]">
                    Sign in to like, reply to, or remove customer reviews
                  </p>
                </div>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-[#B91C1C] text-xs sm:text-sm font-semibold"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-1.5"
                  >
                    Admin Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="Enter admin email"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] outline-none transition-all text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Enter password"
                      className="w-full pl-10 pr-11 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] outline-none transition-all text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] p-1 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-65 text-white font-bold py-3.5 px-6 rounded-xl shadow-md shadow-teal-900/15 transition-all cursor-pointer"
                >
                  {isLoggingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Sign In to Admin Panel</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Authenticated Admin Dashboard */
          <div className="space-y-6">
            {/* Dashboard Header */}
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#ECFEFF] text-[#0F766E] border border-teal-100 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-[#0F172A]">
                    Reviews Admin Dashboard
                  </h1>
                  <p className="text-xs sm:text-sm text-[#64748B]">
                    Signed in as <span className="font-bold text-[#0F172A]">{adminEmail}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fetchAdminReviews(token)}
                  disabled={isLoadingReviews}
                  className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl border border-slate-200 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingReviews ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>

                <Link
                  to="/reviews"
                  className="inline-flex items-center gap-1.5 bg-[#ECFEFF] hover:bg-teal-100 text-[#0F766E] font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl border border-teal-200 transition-colors"
                >
                  <span>View Public Reviews</span>
                </Link>

                <button
                  type="button"
                  onClick={clearSession}
                  className="inline-flex items-center gap-1.5 bg-red-50 hover:bg-red-100 text-[#B91C1C] font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl border border-red-200 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </div>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Total Reviews
                </p>
                <p className="text-2xl sm:text-3xl font-black text-[#0F172A] mt-1">
                  {stats.totalReviews}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Average Rating
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-2xl sm:text-3xl font-black text-[#0F172A]">
                    {stats.totalReviews > 0 ? stats.averageRating.toFixed(1) : '0.0'}
                  </p>
                  <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Liked Reviews
                </p>
                <p className="text-2xl sm:text-3xl font-black text-rose-600 mt-1">
                  {stats.likedCount}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Official Replies
                </p>
                <p className="text-2xl sm:text-3xl font-black text-[#0F766E] mt-1">
                  {stats.repliedCount}
                </p>
              </div>
            </div>

            {/* Feedback Banners */}
            {actionFeedback && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{actionFeedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActionFeedback('')}
                  aria-label="Dismiss notification"
                  className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {dashboardError && (
              <div
                role="alert"
                className="flex items-center gap-2.5 p-4 rounded-2xl bg-red-50 border border-red-200 text-[#B91C1C] text-sm font-semibold"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{dashboardError}</span>
              </div>
            )}

            {/* Search & Filter Controls */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by customer name or review text..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'unreplied', label: 'Needs Reply' },
                  { id: 'liked', label: 'Liked' },
                  { id: 'replied', label: 'Replied' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterMode(tab.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      filterMode === tab.id
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Reviews Management List */}
            {isLoadingReviews ? (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#0F766E] mx-auto" />
                <p className="text-sm font-semibold text-[#64748B]">Loading customer reviews...</p>
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-2">
                <h2 className="text-lg font-extrabold text-[#0F172A]">No matching reviews</h2>
                <p className="text-sm text-[#64748B]">
                  {reviews.length === 0
                    ? 'No customers have submitted reviews yet.'
                    : 'Try clearing your search query or switching filter tabs.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredReviews.map((review) => {
                  const isEditingReply = replyingId === review._id;
                  const isConfirmingDelete = confirmDeleteId === review._id;
                  const hasReply = Boolean(review.adminReply?.text);

                  return (
                    <article
                      key={review._id}
                      className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-[#ECFEFF] border border-teal-100 text-[#0F766E] font-extrabold text-sm flex items-center justify-center shrink-0">
                            {getInitials(review.name)}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-base font-extrabold text-[#0F172A]">
                                {review.name}
                              </h2>
                              <span className="text-xs font-medium text-[#64748B]">
                                • {formatReviewDate(review.createdAt)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <DynamicStarBar rating={review.rating} sizeClass="w-4 h-4" />
                              <span className="text-xs font-bold text-[#0F172A]">
                                {Number(review.rating).toFixed(1)}
                              </span>
                              {review.isLiked && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                                  <span>Liked</span>
                                </span>
                              )}
                              {hasReply && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ECFEFF] text-[#0F766E] border border-teal-200">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Replied</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Moderation Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={likingId === review._id}
                            onClick={() => handleToggleLike(review._id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:opacity-60 ${
                              review.isLiked
                                ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                : 'bg-slate-50 text-[#475569] border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                            }`}
                          >
                            {likingId === review._id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  review.isLiked ? 'fill-rose-500 text-rose-500' : ''
                                }`}
                              />
                            )}
                            <span>{review.isLiked ? 'Liked' : 'Like'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              isEditingReply ? setReplyingId('') : openReplyEditor(review)
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#ECFEFF] text-[#0F766E] border border-teal-200 hover:bg-teal-100 transition-colors cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>{hasReply ? 'Edit Reply' : 'Reply'}</span>
                          </button>

                          {!isConfirmingDelete ? (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(review._id);
                                setReplyingId('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-50 text-[#B91C1C] border border-red-200 hover:bg-red-100 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 bg-red-50 p-1 rounded-xl border border-red-200">
                              <button
                                type="button"
                                disabled={deletingId === review._id}
                                onClick={() => handleDeleteReview(review._id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#B91C1C] hover:bg-red-800 text-white cursor-pointer disabled:opacity-60"
                              >
                                {deletingId === review._id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3 h-3" />
                                )}
                                <span>Confirm Delete</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId('')}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#475569] hover:bg-white cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Review Comment */}
                      <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line break-words">
                        {review.comment}
                      </p>

                      {/* Existing Official Reply Preview */}
                      {hasReply && !isEditingReply && (
                        <div className="rounded-2xl bg-[#ECFEFF]/75 border border-teal-100 p-4 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0F766E] uppercase tracking-wider">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Waqas Pharmacy Official Reply</span>
                            </span>
                            {review.adminReply.repliedAt && (
                              <span className="text-[11px] font-medium text-[#64748B]">
                                {formatReviewDate(review.adminReply.repliedAt)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-[#0F172A] leading-relaxed whitespace-pre-line break-words">
                            {review.adminReply.text}
                          </p>
                        </div>
                      )}

                      {/* Inline Reply Editor */}
                      {isEditingReply && (
                        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor={`reply-${review._id}`}
                              className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]"
                            >
                              Official Reply from Waqas Pharmacy
                            </label>
                            <span className="text-[11px] text-[#64748B]">
                              {replyDraft.length}/1000
                            </span>
                          </div>
                          <textarea
                            id={`reply-${review._id}`}
                            rows={3}
                            maxLength={1000}
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder="Write a warm, helpful reply to this customer..."
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0F172A] focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] outline-none resize-none"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={savingReplyId === review._id || !replyDraft.trim()}
                                onClick={() => handleSaveReply(review._id, replyDraft.trim())}
                                className="inline-flex items-center gap-1.5 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
                              >
                                {savingReplyId === review._id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                <span>Save Reply</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingId('');
                                  setReplyDraft('');
                                }}
                                className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#64748B] hover:bg-slate-200/70 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>

                            {hasReply && (
                              <button
                                type="button"
                                disabled={savingReplyId === review._id}
                                onClick={() => handleSaveReply(review._id, '')}
                                className="text-xs font-bold text-[#B91C1C] hover:underline cursor-pointer"
                              >
                                Remove Reply
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminReviews;
