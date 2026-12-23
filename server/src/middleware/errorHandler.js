function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Handle invalid JSON bodies gracefully
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  const status = err.status || 500;
  const message = status >= 500 ? 'Something went wrong on the server.' : err.message;
  return res.status(status).json({ error: message });
}

module.exports = { notFoundHandler, errorHandler };
