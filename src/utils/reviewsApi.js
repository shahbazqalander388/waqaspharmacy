const API_BASE_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export function buildApiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export async function parseJsonResponse(response, fallbackError) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('Reviews service returned an unexpected response.');
  }
  const data = await response.json();
  if (!response.ok) {
    const err = new Error(data?.message || fallbackError);
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function getFriendlyErrorMessage(error, fallbackMessage) {
  const message = error?.message || '';
  if (
    error?.name === 'TypeError' ||
    /failed to fetch|networkerror|load failed/i.test(message)
  ) {
    return 'Unable to reach the reviews server. Please ensure the backend server is running and try again.';
  }
  return message || fallbackMessage;
}

export function formatReviewDate(dateValue) {
  if (!dateValue) return 'Just now';
  const parsedDate = new Date(dateValue);
  if (Number.isNaN(parsedDate.getTime())) return 'Recently';

  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsedDate);
}

export function getInitials(name) {
  if (!name || typeof name !== 'string') return 'WP';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function calculateSummaryFallback(list) {
  const total = list.length;
  if (total === 0) return { averageRating: 0, totalReviews: 0 };
  const sum = list.reduce((acc, item) => acc + Number(item.rating || 0), 0);
  return {
    averageRating: Number((sum / total).toFixed(1)),
    totalReviews: total,
  };
}
