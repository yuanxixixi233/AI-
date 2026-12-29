import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from 'cloudflare:workers';

export function hasEditorServiceAccess(request: Request): boolean {
  const verifier = env.EDITOR_SERVICE_TOKEN_SHA256;
  if (!verifier || !/^[a-f0-9]{64}$/.test(verifier)) return false;

  // Sites can consume its service header before forwarding the request.
  // Authorization carries the same bearer through to the application.
  const authorization = request.headers.get('authorization')
    ?? request.headers.get('oai-sites-authorization');
  if (!authorization || authorization.length > 256) return false;
  const token = authorization.match(/^Bearer ([A-Za-z0-9._~+/-]+=*)$/i)?.[1];
  if (!token) return false;

  const digest = createHash('sha256').update(token).digest();
  return timingSafeEqual(digest, Buffer.from(verifier, 'hex'));
}

export function hasEditorOwnerAccess(request: Request): boolean {
  const owner = env.EDITOR_OWNER_EMAIL;
  const origin = request.headers.get('origin');
  return Boolean(owner && request.headers.get('oai-authenticated-user-id')
    && request.headers.get('oai-authenticated-user-email')?.toLowerCase() === owner.toLowerCase()
    && (!origin || origin === new URL(request.url).origin)
    && request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json');
}
