export function sendSuccess(res, data, statusCode = 200, meta = undefined) {
  const payload = { success: true, data };
  if (meta) Object.assign(payload, meta);
  return res.status(statusCode).json(payload);
}

export function sendError(res, statusCode, code, message, requestId) {
  return res.status(statusCode).json({
    success: false,
    error: { code, message, requestId }
  });
}
