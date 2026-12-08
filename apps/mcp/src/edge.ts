// WHAT THIS ADDRESS CHECKS BEFORE THE OAUTH LIBRARY SEES A REQUEST, and the one challenge it answers a refused call with.
// Pure, so a test reads them without a Worker.

/** A registration's whole body, and the name an assistant gives itself (shown on the consent, clipped to 80 there). */
export const REGISTRATION_MAX_BYTES = 8_192;
export const CLIENT_NAME_MAX = 200;

/** Why a dynamic registration is refused before it is stored, or null when the library may judge the rest. */
export function registrationProblem(raw: string): string | null {
  if (new TextEncoder().encode(raw).length > REGISTRATION_MAX_BYTES) return `the registration is larger than ${REGISTRATION_MAX_BYTES} bytes`;
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return "the registration is not JSON";
  }
  const name = (body as { client_name?: unknown } | null)?.client_name;
  if (typeof name === "string" && name.length > CLIENT_NAME_MAX) return `client_name is longer than ${CLIENT_NAME_MAX} characters`;
  return null;
}

/** RFC 6750 and the MCP authorization spec: every 401 on `/mcp` says where to sign in again. */
export const challenge = (origin: string) => `Bearer error="invalid_token", resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`;
