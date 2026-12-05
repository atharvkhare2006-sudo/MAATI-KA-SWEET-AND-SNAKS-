export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'API route not found.' });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded image exceeds 5 MB limit.' });
  }

  const statusCode = err instanceof HttpError ? err.statusCode : err.statusCode || 500;
  if (statusCode >= 500) {
    console.error('[API Error]', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }

  return res.status(statusCode).json({
    error: err.message || 'Request failed.',
  });
}
