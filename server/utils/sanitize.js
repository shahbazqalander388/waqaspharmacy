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
export function sanitizeText(value, { preserveNewlines = false } = {}) {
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

export function calculateReviewSummary(reviews) {
  const totalReviews = reviews.length;
  if (totalReviews === 0) {
    return { averageRating: 0, totalReviews: 0 };
  }

  const totalScore = reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0);
  const averageRating = Number((totalScore / totalReviews).toFixed(1));
  return { averageRating, totalReviews };
}
