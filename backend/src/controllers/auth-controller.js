import { authenticate } from '../services/auth-service.js';
import { requestLogFields } from '../utils/log-context.js';
import { safeUserIdentifier } from '../utils/sanitize-data.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function login(req, res) {
  const { email, password } = req.body || {};
  req.log.debug(requestLogFields(req, {
    event: 'AUTHENTICATION_STARTED',
    context: { identifier: safeUserIdentifier(email) }
  }), 'Validação interna das credenciais iniciada');

  const user = authenticate(email, password);
  if (!user) {
    req.log.warn(requestLogFields(req, {
      event: 'LOGIN_FAILED',
      statusCode: 401,
      context: { identifier: safeUserIdentifier(email), result: 'invalid_credentials' }
    }), 'Tentativa de login rejeitada por credenciais inválidas');
    return sendError(res, 401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos.', req.requestId);
  }

  req.userId = user.id;
  req.log.info(requestLogFields(req, {
    event: 'LOGIN_SUCCEEDED',
    statusCode: 200,
    userId: user.id,
    context: { role: user.role }
  }), 'Login realizado com sucesso');

  return sendSuccess(res, { user, requestId: req.requestId });
}
