// -----------------------------------------------------------------------------
// Scene actions: `refresh_balances` (read Monzo now) and `get_balance` (read
// one account or pot). Never fire a scene event as a consequence of an action
// beyond the balance change the refresh itself observes.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { listBalances } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async refresh_balances(gladys, { state }) {
    logger.info('Scene action refresh_balances');
    const snapshot = await state.refresh();
    for (const entry of listBalances(gladys, snapshot)) {
      await gladys.publishStates(entry.states);
    }
    return { accounts: snapshot.accounts.length, pots: snapshot.pots.length };
  },

  async get_balance(gladys, { fields, state }) {
    logger.info(`Scene action get_balance <- ${fields.device}`);
    // A scene reads the freshest value: at most 1 minute old.
    const snapshot = await state.get(60 * 1000);
    const entry = listBalances(gladys, snapshot).find((e) => e.externalId === fields.device);
    if (!entry) {
      throw new Error('Unknown Monzo account or pot');
    }
    return { balance: entry.balance, currency: entry.currency };
  },
};
