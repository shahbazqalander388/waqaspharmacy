import express from 'express';
import Review from '../models/Review.js';

const router = express.Router();

const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 80;
const COMMENT_MIN_LENGTH = 3;
const COMMENT_MAX_LENGTH = 1000;

function stripControlChars(input) {
  let result = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 9 || code === 10 || code === 13) {
      result += input[i];
    }
  }
  return result;
}

/**
 * Strip HTML/script markup and control characters while keeping safe punctuation intact.
 * React escapes JSX output automatically, so avoiding HTML-entity encoding prevents double-escaping.
 */
function sanitizeText(value, { preserveNewlines = false } = {}) {
  if (typeof value !== 'string') return '';

  let cleaned = stripControlChars(
    value
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<[^>]*>/g, '')
  );

  if (preserveNewlines) {
    cleaned = cleaned
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  } else {
    cleaned = cleaned.replace(/\s+/g, ' ');
  }

  return cleaned.trim();
}

function calculateSummary(reviews) {
  const totalReviews = reviews.length;
  if (totalReviews === 0) {
    return { averageRating: 0, totalReviews: 0 };
  }

  const totalScore = reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0);
  const averageRating = Number((totalScore / totalReviews).toFixed(1));
  return { averageRating, totalReviews };
}

function validateReviewPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      isValid: false,
      message: 'Invalid request payload.',
      errors: { form: 'Request body must be a JSON object.' },
    };
  }

  const errors = {};
  const rawName = body.name;
  const rawRating = body.rating;
  const rawComment = body.comment;

  const name = typeof rawName === 'string' ? sanitizeText(rawName) : '';
  if (typeof rawName !== 'string' || !name) {
    errors.name = 'Please enter your name.';
  } else if (name.length < NAME_MIN_LENGTH) {
    errors.name = `Name must be at least ${NAME_MIN_LENGTH} characters long.`;
  } else if (name.length > NAME_MAX_LENGTH) {
    errors.name = `Name cannot exceed ${NAME_MAX_LENGTH} characters.`;
  }

  const rating =
    typeof rawRating === 'number' || (typeof rawRating === 'string' && rawRating.trim() !== '')
      ? Number(rawRating)
      : NaN;

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'Please select a star rating between 1 and 5.';
  }

  const comment =
    typeof rawComment === 'string'
      ? sanitizeText(rawComment, { preserveNewlines: true })
      : '';
  if (typeof rawComment !== 'string' || !comment) {
    errors.comment = 'Please write a short comment about your experience.';
  } else if (comment.length < COMMENT_MIN_LENGTH) {
    errors.comment = `Comment must be at least ${COMMENT_MIN_LENGTH} characters long.`;
  } else if (comment.length > COMMENT_MAX_LENGTH) {
    errors.comment = `Comment cannot exceed ${COMMENT_MAX_LENGTH} characters.`;
  }

  const errorMessages = Object.values(errors);
  return {
    isValid: errorMessages.length === 0,
    message: errorMessages[0] || '',
    errors,
    sanitized: { name, rating, comment },
  };
}

// GET /api/reviews - Fetch all reviews (newest first) with aggregate summary
router.get('/', async (_req, res, next) => {
  try {
    const reviews = await Review.find().sort({ createdAt: -1, _id: -1 }).lean();
    const { averageRating, totalReviews } = calculateSummary(reviews);

    res.status(200).json({
      reviews,
      averageRating,
      totalReviews,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/reviews - Validate, sanitize, and save a new customer review
router.post('/', async (req, res, next) => {
  try {
    const validation = validateReviewPayload(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: validation.message,
        errors: validation.errors,
      });
    }

    const createdReview = await Review.create(validation.sanitized);

    const [summary] = await Review.aggregate([
      {
        $group: {
          _id: null,
          totalReviews: { $sum: 1 },
          averageRating: { $avg: '$rating' },
        },
      },
    ]);

    const totalReviews = summary?.totalReviews ?? 1;
    const averageRating = summary?.averageRating
      ? Number(summary.averageRating.toFixed(1))
      : validation.sanitized.rating;

    return res.status(201).json({
      message: 'Thank you! Your review has been published.',
      review: createdReview.toObject(),
      averageRating,
      totalReviews,
    });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      const errors = {};
      for (const [field, detail] of Object.entries(error.errors || {})) {
        errors[field] = detail.message;
      }
      const firstError = Object.values(errors)[0] || 'Validation failed.';
      return res.status(400).json({ message: firstError, errors });
    }
    return next(error);
  }
});

export default router;
