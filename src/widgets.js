// -----------------------------------------------------------------------------
// Dashboard widget `monzo_balances`: the balance of every account and pot, and
// a button to refresh them.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { listBalances } from './devices/index.js';

const logger = createLogger({ name: 'widgets' });

export const BALANCES_WIDGET = 'monzo_balances';
const ACTIONS = { REFRESH: 'refresh' };

const CURRENCY_SYMBOLS = { GBP: '£', EUR: '€', USD: '$' };

// A `status` component holds 10 rows at most, value ≤ 40 characters.
const MAX_ROWS = 10;

function formatAmount(amount, currency) {
  const symbol = CURRENCY_SYMBOLS[currency] ?? `${currency ?? ''} `;
  const sign = amount < 0 ? '-' : '';
  return `${sign}${symbol}${Math.abs(amount).toFixed(2)}`;
}

export const WIDGETS = {
  [BALANCES_WIDGET]: {
    async get(gladys, { state }) {
      logger.debug(`onWidgetGet <- ${BALANCES_WIDGET}`);
      let snapshot;
      try {
        snapshot = await state.get(60 * 1000);
      } catch (err) {
        logger.warn(`Widget could not read Monzo: ${err.message}`);
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: {
                en: 'Monzo is not reachable: check the integration.',
                fr: "Monzo est injoignable : vérifiez l'intégration.",
                de: 'Monzo ist nicht erreichbar: Integration prüfen.',
                es: 'Monzo no está accesible: revisa la integración.',
              },
            },
          ],
        };
      }
      const items = listBalances(gladys, snapshot)
        .slice(0, MAX_ROWS)
        .map((entry) => ({
          label: entry.name.slice(0, 40),
          icon: entry.kind === 'pot' ? 'piggy-bank' : 'wallet',
          value: formatAmount(entry.balance, entry.currency),
          color: entry.balance < 0 ? WIDGET_COLORS.DANGER : WIDGET_COLORS.NEUTRAL,
        }));
      const components = [];
      if (items.length > 0) {
        components.push({ type: 'status', items });
      } else {
        components.push({
          type: 'text',
          text: {
            en: 'No account yet: connect Monzo in the integration settings.',
            fr: "Aucun compte : connectez Monzo dans les réglages de l'intégration.",
            de: 'Noch kein Konto: Monzo in den Integrationseinstellungen verbinden.',
            es: 'Aún no hay cuentas: conecta Monzo en los ajustes de la integración.',
          },
        });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH, params: {} },
      });
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, state }) {
      logger.info(`onWidgetAction <- ${BALANCES_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        const snapshot = await state.refresh();
        for (const entry of listBalances(gladys, snapshot)) {
          await gladys.publishStates(entry.states);
        }
        return {
          en: 'Balances refreshed.',
          fr: 'Soldes rafraîchis.',
          de: 'Salden aktualisiert.',
          es: 'Saldos actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
