import express from 'express';
import mongoose from 'mongoose';
import Review from '../models/Review.js';
import {
  createAdminToken,
  requireAdmin,
  verifyAdminCredentials,
} from '../utils/auth.js';
import { calculateReviewSummary, sanitizeText } from '../utils/sanitize.js';

const router = express.Router();

const REPLY_MAX_LENGTH = 1000;

// POST /api/admin/login - Authenticate admin credentials and return signed Bearer token
router.post('/login', (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({
      message: 'Please enter both email and password.',
    });
  }

  const check = verifyAdminCredentials(email, password);
  if (check.notConfigured) {
    return res.status(503).json({
      message:
        'Admin credentials are not configured on the server. Set ADMIN_EMAIL and ADMIN_PASSWORD in environment variables.',
    });
  }

  if (!check.ok) {
    return res.status(401).json({
      message: 'Invalid admin email or password.',
    });
  }

  const token = createAdminToken(check.email);
  return res.status(200).json({
    message: 'Login successful.',
    token,
    admin: { email: check.email },
  });
});

// GET /api/admin/verify - Validate current admin token
router.get('/verify', requireAdmin, (req, res) => {
  return res.status(200).json({
    authenticated: true,
    admin: { email: req.admin.email },
  });
});

// GET /api/admin/reviews - Fetch all reviews + admin moderation stats
router.get('/reviews', requireAdmin, async (_req, res, next) => {
  try {
    const reviews = await Review.find().sort({ createdAt: -1, _id: -1 }).lean();
    const { averageRating, totalReviews } = calculateReviewSummary(reviews);
    const likedCount = reviews.filter((r) => Boolean(r.isLiked)).length;
    const repliedCount = reviews.filter((r) => Boolean(r.adminReply?.text)).length;

    return res.status(200).json({
      reviews,
      averageRating,
      totalReviews,
      likedCount,
      repliedCount,
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/admin/reviews/:id/like - Toggle official Pharmacy like on a review
router.patch('/reviews/:id/like', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid review ID.' });
    }

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ message: 'Review not found.' });
    }

    const nextLiked = !review.isLiked;
    review.isLiked = nextLiked;
    review.likesCount = nextLiked
      ? Math.max(1, Number(review.likesCount || 0) + 1)
      : Math.max(0, Number(review.likesCount || 0) - 1);

    await review.save();

    return res.status(200).json({
      message: nextLiked ? 'Review liked.' : 'Like removed.',
      review: review.toObject(),
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/admin/reviews/:id/reply - Add, update, or clear official Pharmacy reply
router.patch('/reviews/:id/reply', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid review ID.' });
    }

    const rawReply = req.body?.reply;
    if (typeof rawReply !== 'string') {
      return res.status(400).json({ message: 'Reply text must be a string.' });
    }

    const sanitizedReply = sanitizeText(rawReply, { preserveNewlines: true });
    if (sanitizedReply.length > REPLY_MAX_LENGTH) {
      return res.status(400).json({
        message: `Reply cannot exceed ${REPLY_MAX_LENGTH} characters.`,
      });
    }

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ message: 'Review not found.' });
    }

    review.adminReply = sanitizedReply
      ? { text: sanitizedReply, repliedAt: new Date() }
      : { text: '', repliedAt: null };

    await review.save();

    return res.status(200).json({
      message: sanitizedReply ? 'Reply published.' : 'Reply removed.',
      review: review.toObject(),
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/admin/reviews/:id - Permanently delete a review
router.delete('/reviews/:id', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid review ID.' });
    }

    const deleted = await Review.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Review not found.' });
    }

    const [summary] = await Review.aggregate([
      {
        $group: {
          _id: null,
          totalReviews: { $sum: 1 },
          averageRating: { $avg: '$rating' },
        },
      },
    ]);

    const totalReviews = summary?.totalReviews ?? 0;
    const averageRating = summary?.averageRating
      ? Number(summary.averageRating.toFixed(1))
      : 0;

    return res.status(200).json({
      message: 'Review deleted successfully.',
      deletedId: id,
      averageRating,
      totalReviews,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
