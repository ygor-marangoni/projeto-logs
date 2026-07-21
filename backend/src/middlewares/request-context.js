import { randomUUID } from 'node:crypto';

const REQUEST_ID_PATTERN = /^[a-zA-Z0-9._:-]{1,128}$/;

export function requestContext(req, res, next) {
  const incomingId = req.get('x-request-id');
  req.requestId = incomingId && REQUEST_ID_PATTERN.test(incomingId) ? incomingId : randomUUID();
  req.id = req.requestId;
  req.startedAt = process.hrtime.bigint();
  res.setHeader('x-request-id', req.requestId);
  next();
}
