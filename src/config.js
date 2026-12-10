// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. Keys outside the schema (`access_token`, `refresh_token`,
// `token_expires_at`) are the OAuth2 tokens: stored through `setConfig`, never
// shown in the UI.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of Monzo. Gladys polls at most once a minute:
  // slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...raw,
    client_id: typeof raw.client_id === 'string' ? raw.client_id.trim() : '',
    client_secret: typeof raw.client_secret === 'string' ? raw.client_secret.trim() : '',
    poll_frequency: Number.isFinite(frequency) ? frequency : DEFAULT_CONFIG.poll_frequency,
  };
}
