// -----------------------------------------------------------------------------
// Monzo API client (https://docs.monzo.com). OAuth2 authorization-code flow:
// the user authorizes in the browser, then approves the access in the Monzo
// app (strong customer authentication). Access tokens last a few hours and the
// refresh token rotates: both are saved in the integration config after every
// refresh.
//
// Monzo amounts are integers in minor units (pence): `balance: 1234` is 12.34.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'monzo' });

export const API_URL = 'https://api.monzo.com';
export const AUTH_URL = 'https://auth.monzo.com';

// A token expiring within this margin is refreshed before the call.
const REFRESH_MARGIN_MS = 60 * 1000;
// `fetch` alone waits up to 5 minutes for a silent server: every request gives
// up after this deadline.
export const REQUEST_TIMEOUT_MS = 15_000;

export class MonzoAuthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MonzoAuthError';
  }
}

/** Convert Monzo minor units (pence) to a major-unit amount (pounds). */
export function toMajor(minor) {
  return Math.round(Number(minor ?? 0)) / 100;
}

/** URL the user opens to authorize the integration. */
export function buildAuthorizeUrl(clientId, redirectUri, state) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    state,
  });
  return `${AUTH_URL}/?${params}`;
}

/**
 * Create a client bound to the gladys SDK instance (token storage) and to a
 * config getter. `fetchImpl` is injectable so the tests never touch the network.
 */
export function createMonzoClient(gladys, getConfig, fetchImpl = globalThis.fetch) {
  async function tokenRequest(body) {
    const response = await fetchImpl(`${API_URL}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      // Never log the body: it can echo credentials.
      throw new MonzoAuthError(`Monzo refused the token request (HTTP ${response.status})`);
    }
    const tokens = await response.json();
    const stored = {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token ?? '',
      token_expires_at: Date.now() + Number(tokens.expires_in ?? 0) * 1000,
    };
    await gladys.setConfig(stored);
    return stored;
  }

  async function exchangeCode(code, redirectUri) {
    const { client_id, client_secret } = getConfig();
    return tokenRequest({
      grant_type: 'authorization_code',
      client_id,
      client_secret,
      redirect_uri: redirectUri,
      code,
    });
  }

  async function accessToken() {
    const config = getConfig();
    if (!config.access_token) {
      throw new MonzoAuthError('Not connected to Monzo');
    }
    if (Number(config.token_expires_at) - Date.now() > REFRESH_MARGIN_MS) {
      return config.access_token;
    }
    if (!config.refresh_token) {
      throw new MonzoAuthError('The Monzo token expired and cannot be refreshed');
    }
    logger.info('Refreshing the Monzo access token');
    const stored = await tokenRequest({
      grant_type: 'refresh_token',
      client_id: config.client_id,
      client_secret: config.client_secret,
      refresh_token: config.refresh_token,
    });
    // `setConfig` refreshes the SDK config, but keep the local copy coherent.
    Object.assign(config, stored);
    return stored.access_token;
  }

  async function get(path, query = {}) {
    const token = await accessToken();
    const response = await fetchImpl(`${API_URL}${path}?${new URLSearchParams(query)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 403) {
      throw new MonzoAuthError(
        `Monzo refused the access (HTTP ${response.status}): approve it in the Monzo app or reconnect`,
      );
    }
    if (!response.ok) {
      throw new Error(`Monzo API error on ${path} (HTTP ${response.status})`);
    }
    return response.json();
  }

  /**
   * Read the whole picture in one go: the open accounts with their balance,
   * and the savings pots of each account. Failing pots never hide the
   * accounts' balances.
   */
  async function fetchSnapshot() {
    const { accounts: rawAccounts = [] } = await get('/accounts');
    const accounts = [];
    const pots = [];
    for (const account of rawAccounts.filter((a) => !a.closed)) {
      const balance = await get('/balance', { account_id: account.id });
      accounts.push({
        id: account.id,
        description: account.description || account.type || 'Monzo',
        type: account.type,
        currency: balance.currency,
        balance: toMajor(balance.balance),
        total_balance: toMajor(balance.total_balance),
        spend_today: toMajor(balance.spend_today),
      });
      try {
        const { pots: rawPots = [] } = await get('/pots', { current_account_id: account.id });
        for (const pot of rawPots.filter((p) => !p.deleted)) {
          pots.push({
            id: pot.id,
            name: pot.name,
            currency: pot.currency,
            balance: toMajor(pot.balance),
          });
        }
      } catch (err) {
        if (err instanceof MonzoAuthError) throw err;
        logger.warn(`Could not read the pots of ${account.id}: ${err.message}`);
      }
    }
    return { accounts, pots };
  }

  return { exchangeCode, fetchSnapshot };
}
