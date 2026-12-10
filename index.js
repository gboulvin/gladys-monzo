// -----------------------------------------------------------------------------
// Entry point of the Monzo integration: SDK wiring only. The Monzo logic lives
// in src/. Handlers are registered BEFORE connect().
//
// Environment variables provided by the Gladys supervisor (read by the SDK):
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR.
// -----------------------------------------------------------------------------

import { randomUUID } from 'node:crypto';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { MonzoAuthError, buildAuthorizeUrl, createMonzoClient } from './src/monzo.js';
import { buildDiscoveredDevices, createMonzoState, createPoller } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const client = createMonzoClient(gladys, () => config);
const state = createMonzoState(gladys, client);
const pollDevice = createPoller(gladys, state);

// Anti-CSRF value of the pending OAuth2 authorization.
let oauthState;

const NOT_CONNECTED = {
  en: 'Not connected to Monzo: use the Connect button, then approve in the Monzo app.',
  fr: "Non connecté à Monzo : utilisez le bouton Connecter, puis validez dans l'application Monzo.",
  de: 'Nicht mit Monzo verbunden: Verbinden-Taste nutzen, dann in der Monzo-App bestätigen.',
  es: 'No conectado a Monzo: usa el botón Conectar y aprueba en la app de Monzo.',
};

// An authentication failure is shown in the Configuration screen; any other
// error is a passing network problem and the next poll retries.
async function reportFailure(err) {
  if (err instanceof MonzoAuthError) {
    await gladys.setConnectionStatus(false, NOT_CONNECTED).catch(() => {});
  }
}

async function syncDevices() {
  const snapshot = await state.refresh();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, snapshot));
  await gladys.setConnectionStatus(true);
  refreshWidgets(gladys);
}

// --- OAuth2: the "Connect" button of the Configuration screen ----------------
gladys.onOAuthAuthorizeUrl(async (key, redirectUri) => {
  if (!config.client_id || !config.client_secret) {
    throw new Error('Fill in and save the Monzo client ID and secret first');
  }
  oauthState = randomUUID();
  return buildAuthorizeUrl(config.client_id, redirectUri, oauthState);
});

gladys.onOAuthCallback(async (key, { code, state: returnedState, redirectUri }) => {
  if (!oauthState || returnedState !== oauthState) {
    throw new Error('OAuth state mismatch');
  }
  oauthState = undefined;
  await client.exchangeCode(code, redirectUri);
  config = normalizeConfig(await gladys.getConfig());
  logger.info('Monzo authorized: waiting for the approval in the Monzo app');
  // The access only works once the user approved it in the Monzo app: do not
  // fail the callback if the first read is refused yet.
  await syncDevices().catch(reportFailure);
});

// --- Discovery ----------------------------------------------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  try {
    await syncDevices();
  } catch (err) {
    await reportFailure(err);
    throw err;
  }
});

// --- Polling ------------------------------------------------------------------
gladys.onPoll(async (device) => {
  try {
    if (!(await pollDevice(device, config))) {
      logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
    }
  } catch (err) {
    await reportFailure(err);
    throw err;
  }
});

// --- Manifest action: "Test the connection" button ----------------------------
gladys.onAction('test_connection', async () => {
  try {
    const snapshot = await state.refresh();
    return {
      en: `Monzo OK: ${snapshot.accounts.length} account(s), ${snapshot.pots.length} pot(s).`,
      fr: `Monzo OK : ${snapshot.accounts.length} compte(s), ${snapshot.pots.length} cagnotte(s).`,
      de: `Monzo OK: ${snapshot.accounts.length} Konto/Konten, ${snapshot.pots.length} Pot(s).`,
      es: `Monzo OK: ${snapshot.accounts.length} cuenta(s), ${snapshot.pots.length} hucha(s).`,
    };
  } catch (err) {
    await reportFailure(err);
    throw err;
  }
});

// --- Scene actions -------------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, state }));
}

// --- Dashboard widgets ---------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, state }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, state }),
    );
  }
}

// --- Configuration updated by the user ------------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
});

// --- Connection lifecycle -------------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    if (!config.access_token) {
      // Nothing to read until the user connected the account.
      await gladys.setConnectionStatus(false, NOT_CONNECTED);
      return;
    }
    await syncDevices();
  } catch (err) {
    logger.error('Post-connection initialization failed', err.message);
    await gladys
      .setConnectionStatus(
        false,
        err instanceof MonzoAuthError
          ? NOT_CONNECTED
          : {
              en: 'Initialization failed, check the integration logs.',
              fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
              de: 'Initialisierung fehlgeschlagen, Integrationsprotokolle prüfen.',
              es: 'La inicialización falló, revisa los registros de la integración.',
            },
      )
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Monzo integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
