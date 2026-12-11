import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Star,
  MessageSquarePlus,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Quote,
} from 'lucide-react';
import Section from './common/Section';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const REVIEWS_API_URL = `${API_BASE_URL}/api/reviews`;

const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 80;
const COMMENT_MIN_LENGTH = 3;
const COMMENT_MAX_LENGTH = 1000;

function formatReviewDate(dateValue) {
  if (!dateValue) return 'Just now';
  const parsedDate = new Date(dateValue);
  if (Number.isNaN(parsedDate.getTime())) return 'Recently';

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsedDate);
}

function getInitials(name) {
  if (!name || typeof name !== 'string') return 'WP';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getFriendlyErrorMessage(error, fallbackMessage) {
  const message = error?.message || '';
  if (
    error?.name === 'TypeError' ||
    /failed to fetch|networkerror|load failed/i.test(message)
  ) {
    return 'Unable to reach the reviews server. Please ensure the backend server is running and try again.';
  }
  return message || fallbackMessage;
}

function calculateSummaryFallback(list) {
  const total = list.length;
  if (total === 0) return { averageRating: 0, totalReviews: 0 };
  const sum = list.reduce((acc, item) => acc + Number(item.rating || 0), 0);
  return {
    averageRating: Number((sum / total).toFixed(1)),
    totalReviews: total,
  };
}

function DynamicStarBar({ rating, sizeClass = 'w-5 h-5' }) {
  const clamped = Math.max(0, Math.min(5, Number(rating) || 0));

  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={`Rated ${clamped.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const fillPercent = Math.max(0, Math.min(1, clamped - (starIndex - 1))) * 100;

        return (
          <span key={starIndex} className={`relative inline-block ${sizeClass}`}>
            <Star className={`${sizeClass} text-slate-200 fill-slate-200`} aria-hidden="true" />
            {fillPercent > 0 && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fillPercent}%` }}
              >
                <Star
                  className={`${sizeClass} text-amber-400 fill-amber-400`}
                  aria-hidden="true"
                />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

const ReviewsSection = () => {
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const [name, setName] = useState('');
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  const nameInputRef = useRef(null);
  const formRef = useRef(null);

  const loadReviews = useCallback(async (signal) => {
    setIsLoading(true);
    setFetchError('');

    try {
      const response = await fetch(REVIEWS_API_URL, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Reviews service returned an unexpected response.');
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Unable to load customer reviews right now.');
      }

      const incomingReviews = Array.isArray(data.reviews) ? data.reviews : [];
      const fallback = calculateSummaryFallback(incomingReviews);

      setReviews(incomingReviews);
      setAverageRating(
        typeof data.averageRating === 'number' ? data.averageRating : fallback.averageRating
      );
      setTotalReviews(
        typeof data.totalReviews === 'number' ? data.totalReviews : fallback.totalReviews
      );
    } catch (error) {
      if (error?.name === 'AbortError') return;
      setFetchError(
        getFriendlyErrorMessage(
          error,
          'Could not connect to the reviews server. Please try again.'
        )
      );
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadReviews(controller.signal);
    return () => controller.abort();
  }, [loadReviews]);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      nameInputRef.current?.focus();
    }, 350);
  };

  const validateForm = () => {
    const errors = {};
    const trimmedName = name.trim();
    const trimmedComment = comment.trim();

    if (!rating || rating < 1 || rating > 5) {
      errors.rating = 'Please select a star rating from 1 to 5.';
    }

    if (!trimmedName) {
      errors.name = 'Please enter your name.';
    } else if (trimmedName.length < NAME_MIN_LENGTH) {
      errors.name = `Name must be at least ${NAME_MIN_LENGTH} characters.`;
    } else if (trimmedName.length > NAME_MAX_LENGTH) {
      errors.name = `Name cannot exceed ${NAME_MAX_LENGTH} characters.`;
    }

    if (!trimmedComment) {
      errors.comment = 'Please share your experience in the comment box.';
    } else if (trimmedComment.length < COMMENT_MIN_LENGTH) {
      errors.comment = `Comment must be at least ${COMMENT_MIN_LENGTH} characters.`;
    } else if (trimmedComment.length > COMMENT_MAX_LENGTH) {
      errors.comment = `Comment cannot exceed ${COMMENT_MAX_LENGTH} characters.`;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      const response = await fetch(REVIEWS_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          rating,
          comment: comment.trim(),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Unable to reach the reviews API. Please check your configuration.');
      }

      const data = await response.json();

      if (!response.ok) {
        if (data?.errors && typeof data.errors === 'object') {
          setFieldErrors(data.errors);
        }
        throw new Error(data?.message || 'Failed to submit your review.');
      }

      if (data?.review) {
        setReviews((prev) => {
          const filtered = prev.filter((item) => item._id !== data.review._id);
          const updated = [data.review, ...filtered];
          const fallback = calculateSummaryFallback(updated);

          setAverageRating(
            typeof data.averageRating === 'number' ? data.averageRating : fallback.averageRating
          );
          setTotalReviews(
            typeof data.totalReviews === 'number' ? data.totalReviews : fallback.totalReviews
          );

          return updated;
        });
      }

      setName('');
      setRating(0);
      setHoveredRating(0);
      setComment('');
      setFieldErrors({});
      setFetchError('');
      setSubmitSuccess(data?.message || 'Thank you! Your review has been published.');
    } catch (error) {
      setSubmitError(
        getFriendlyErrorMessage(
          error,
          'Something went wrong while submitting your review. Please try again.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeStarPreview = hoveredRating || rating;

  return (
    <Section
      id="reviews"
      className="bg-slate-50/70 border-y border-slate-100"
      title="Customer Reviews & Ratings"
      subtitle="Patient Feedback"
      description="Real feedback from patients and families across Peshawar who trust Waqas Pharmacy for genuine medicines and clinical care."
    >
      {/* Top Summary Bar */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45 }}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-8 mb-8 lg:mb-10"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
            <div className="flex items-baseline gap-1.5 bg-[#ECFEFF] border border-teal-100 rounded-2xl px-5 py-3.5 w-fit">
              <span className="text-4xl sm:text-5xl font-black text-[#0F172A] tracking-tight">
                {totalReviews > 0 ? averageRating.toFixed(1) : '0.0'}
              </span>
              <span className="text-base sm:text-lg font-bold text-[#0F766E]">/5</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <DynamicStarBar rating={averageRating} sizeClass="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                  {totalReviews > 0 ? `${averageRating.toFixed(1)} Average` : 'Awaiting Reviews'}
                </span>
              </div>
              <p className="text-sm sm:text-base font-semibold text-[#64748B]">
                {isLoading
                  ? 'Loading customer ratings...'
                  : totalReviews === 0
                    ? 'No reviews yet — be the first to rate your experience'
                    : `Based on ${totalReviews} ${totalReviews === 1 ? 'verified review' : 'verified reviews'}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={scrollToForm}
              className="inline-flex items-center justify-center gap-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md shadow-teal-900/15 transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>Write a Review</span>
            </button>
          </div>
        </div>
      </motion.div>

      {/* Main Layout: Reviews Grid + Write a Review Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Write a Review Form */}
        <motion.div
          ref={formRef}
          id="write-review-form"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45, delay: 0.05 }}
          className="lg:col-span-5 order-2 lg:order-1 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-8 lg:sticky lg:top-32"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[#ECFEFF] text-[#0F766E] flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-[#0F172A]">Write a Review</h3>
              <p className="text-xs text-[#64748B]">Share your experience with our pharmacy team</p>
            </div>
          </div>

          {submitSuccess && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{submitSuccess}</span>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-[#B91C1C] text-xs sm:text-sm font-semibold"
            >
              <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {/* Interactive Star Selector */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-2">
                Your Rating <span className="text-[#B91C1C]">*</span>
              </span>
              <div
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                onMouseLeave={() => setHoveredRating(0)}
              >
                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const isActive = starValue <= activeStarPreview;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={rating === starValue}
                        aria-label={`Rate ${starValue} out of 5 stars`}
                        onMouseEnter={() => setHoveredRating(starValue)}
                        onClick={() => {
                          setRating(starValue);
                          setSubmitSuccess('');
                          setFieldErrors((prev) => ({ ...prev, rating: undefined }));
                        }}
                        className="p-1 rounded-lg transition-transform duration-150 hover:scale-115 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                      >
                        <Star
                          className={`w-6 h-6 sm:w-7 sm:h-7 transition-colors duration-150 ${
                            isActive
                              ? 'text-amber-400 fill-amber-400 drop-shadow-2xs'
                              : 'text-slate-300 fill-transparent hover:text-amber-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-bold text-[#0F766E] min-w-[72px] text-right">
                  {activeStarPreview ? RATING_LABELS[activeStarPreview] : 'Select stars'}
                </span>
              </div>
              {fieldErrors.rating && (
                <p role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                  {fieldErrors.rating}
                </p>
              )}
            </div>

            {/* Reviewer Name */}
            <div>
              <label
                htmlFor="review-name"
                className="block text-xs font-bold uppercase tracking-wider text-[#0F172A] mb-1.5"
              >
                Your Name <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="review-name"
                type="text"
                maxLength={NAME_MAX_LENGTH}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSubmitSuccess('');
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                placeholder="e.g. Tariq Mahmood"
                aria-invalid={Boolean(fieldErrors.name)}
                className={`w-full px-4 py-3 rounded-xl border bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] outline-none transition-all text-sm ${
                  fieldErrors.name ? 'border-red-400' : 'border-slate-200'
                }`}
              />
              {fieldErrors.name && (
                <p role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            {/* Review Comment */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="review-comment"
                  className="block text-xs font-bold uppercase tracking-wider text-[#0F172A]"
                >
                  Your Review <span className="text-[#B91C1C]">*</span>
                </label>
                <span className="text-[11px] font-medium text-[#64748B]">
                  {comment.length}/{COMMENT_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="review-comment"
                rows={4}
                maxLength={COMMENT_MAX_LENGTH}
                value={comment}
                onChange={(e) => {
                  setComment(e.target.value);
                  setSubmitSuccess('');
                  if (fieldErrors.comment) {
                    setFieldErrors((prev) => ({ ...prev, comment: undefined }));
                  }
                }}
                placeholder="Tell us about medicine authenticity, pharmacist advice, or delivery speed..."
                aria-invalid={Boolean(fieldErrors.comment)}
                className={`w-full px-4 py-3 rounded-xl border bg-[#F8FAFC] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 focus:border-[#0F766E] outline-none transition-all resize-none text-sm ${
                  fieldErrors.comment ? 'border-red-400' : 'border-slate-200'
                }`}
              />
              {fieldErrors.comment && (
                <p role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                  {fieldErrors.comment}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-65 disabled:cursor-not-allowed text-white font-bold py-3.5 px-6 rounded-xl shadow-md shadow-teal-900/15 transition-all duration-200 cursor-pointer hover:-translate-y-0.5 text-sm sm:text-base"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting Review...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Submit Review</span>
                </>
              )}
            </button>
          </form>
        </motion.div>

        {/* Reviews Grid */}
        <div className="lg:col-span-7 order-1 lg:order-2">
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5" aria-busy="true">
              {[1, 2, 3, 4].map((skeleton) => (
                <div
                  key={skeleton}
                  className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4 animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-slate-200" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-slate-200 rounded w-1/2" />
                      <div className="h-3 bg-slate-100 rounded w-1/3" />
                    </div>
                  </div>
                  <div className="h-4 bg-slate-100 rounded w-28" />
                  <div className="space-y-2">
                    <div className="h-3 bg-slate-100 rounded w-full" />
                    <div className="h-3 bg-slate-100 rounded w-5/6" />
                  </div>
                </div>
              ))}
            </div>
          ) : fetchError ? (
            <div className="bg-white rounded-3xl border border-red-200 p-8 text-center space-y-4 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#B91C1C] flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-extrabold text-[#0F172A]">
                  Unable to Load Reviews
                </h3>
                <p className="text-sm text-[#64748B] max-w-md mx-auto">{fetchError}</p>
              </div>
              <button
                type="button"
                onClick={() => loadReviews()}
                className="inline-flex items-center gap-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm px-5 py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Again</span>
              </button>
            </div>
          ) : reviews.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 text-center space-y-4 shadow-xs">
              <div className="w-14 h-14 rounded-2xl bg-[#ECFEFF] text-[#0F766E] flex items-center justify-center mx-auto">
                <MessageSquarePlus className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-extrabold text-[#0F172A]">No Customer Reviews Yet</h3>
                <p className="text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
                  Have you visited Waqas Pharmacy or ordered medicines via WhatsApp? Be the first
                  to share your feedback with our community.
                </p>
              </div>
              <button
                type="button"
                onClick={scrollToForm}
                className="inline-flex items-center gap-2 bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm px-5 py-3 rounded-xl transition-colors cursor-pointer"
              >
                <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
                <span>Leave the First Review</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {reviews.map((review, index) => (
                <motion.article
                  key={review._id || `${review.name}-${index}`}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.25) }}
                  className="bg-white rounded-3xl border border-slate-200/80 hover:border-teal-200/80 p-6 shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col justify-between relative group"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-[#ECFEFF] border border-teal-100 text-[#0F766E] font-extrabold text-sm flex items-center justify-center shrink-0">
                          {getInitials(review.name)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-extrabold text-[#0F172A] truncate">
                            {review.name}
                          </h3>
                          <time
                            dateTime={review.createdAt || undefined}
                            className="text-xs font-medium text-[#64748B] block"
                          >
                            {formatReviewDate(review.createdAt)}
                          </time>
                        </div>
                      </div>
                      <Quote
                        className="w-5 h-5 text-teal-100 group-hover:text-teal-200 transition-colors shrink-0"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <DynamicStarBar rating={review.rating} sizeClass="w-4 h-4" />
                      <span className="text-xs font-bold text-[#0F172A]">
                        {Number(review.rating).toFixed(1)}
                      </span>
                    </div>

                    <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line break-words">
                      {review.comment}
                    </p>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </div>
    </Section>
  );
};

export default ReviewsSection;
