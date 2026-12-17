/**
 * Server-side Google Apps Script HTTPS bridge.
 * Keeps GAS_WEB_APP_URL and GAS_SHARED_SECRET exclusively on the server.
 */

const ALLOWED_GAS_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

function getValidatedGasUrl(): string | null {
  const raw = process.env.GAS_WEB_APP_URL?.trim();
  if (!raw) return null;

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_GAS_HOSTS.has(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isGasBridgeEnabled(): boolean {
  return Boolean(getValidatedGasUrl());
}

export async function forwardToGas(
  action: string,
  payload: Record<string, unknown>
): Promise<{ synced: boolean; status?: number; message?: string }> {
  const gasUrl = getValidatedGasUrl();
  if (!gasUrl) {
    return { synced: false, message: 'GAS_WEB_APP_URL not configured; using built-in JSON DB.' };
  }

  const secret = process.env.GAS_SHARED_SECRET?.trim() || '';

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        secret,
        action,
        payload,
        sentAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return {
        synced: false,
        status: response.status,
        message: `Google Apps Script returned HTTP ${response.status}`,
      };
    }

    return { synced: true, status: response.status };
  } catch (err) {
    return {
      synced: false,
      message: err instanceof Error ? err.message : 'Google Apps Script sync failed',
    };
  }
}
