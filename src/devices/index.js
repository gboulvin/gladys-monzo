// -----------------------------------------------------------------------------
// Monzo devices: one device per open account (balance, balance with the pots,
// spent today) and one per savings pot (balance). Devices are discovered from
// the Monzo API, so there is no static registry: the platform ids (account and
// pot ids given by Monzo) build the external ids, which stay stable forever.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const ACCOUNT_TYPE = 'account';
export const POT_TYPE = 'pot';

// Scene trigger keys fired by this module: each one must be declared in the
// manifest `scene_triggers` (see test/manifest.test.js).
export const SCENE_TRIGGER_KEYS = ['balance_changed'];

export const FEATURE = {
  BALANCE: 'balance',
  TOTAL_BALANCE: 'total-balance',
  SPEND_TODAY: 'spend-today',
};

// Monzo is a UK bank: every amount is in pounds sterling.
const UNIT = DEVICE_FEATURE_UNITS.POUND_STERLING;

// Gladys polls a device at most once a minute; the user's slower interval is
// applied by skipping polls (see createPoller).
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

// A balance can be negative (overdraft) and large: wide bounds, never null.
const MIN = -1000000;
const MAX = 1000000;

function moneyFeature(ids, key, name) {
  return {
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
    type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
    unit: UNIT,
    min: MIN,
    max: MAX,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

function baseDevice(name, ids, features) {
  return {
    name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

/** External id of an account or pot device. */
export function deviceExternalId(gladys, type, platformId) {
  return gladys.externalIds(type, platformId).device;
}

/** The discovery payload: every account and every pot of the snapshot. */
export function buildDiscoveredDevices(gladys, snapshot) {
  const accounts = snapshot.accounts.map((account) => {
    const ids = gladys.externalIds(ACCOUNT_TYPE, account.id);
    return baseDevice(`Monzo ${account.description}`.slice(0, 100), ids, [
      moneyFeature(ids, FEATURE.BALANCE, 'Balance'),
      moneyFeature(ids, FEATURE.TOTAL_BALANCE, 'Balance including pots'),
      moneyFeature(ids, FEATURE.SPEND_TODAY, 'Spent today'),
    ]);
  });
  const pots = snapshot.pots.map((pot) => {
    const ids = gladys.externalIds(POT_TYPE, pot.id);
    return baseDevice(`Monzo pot ${pot.name}`.slice(0, 100), ids, [
      moneyFeature(ids, FEATURE.BALANCE, 'Balance'),
    ]);
  });
  return [...accounts, ...pots];
}

/**
 * The balances of every device of the snapshot, as
 * `[{ externalId, name, kind, currency, balance, states }]`, `states` being the
 * `publishStates` entries of the device.
 */
export function listBalances(gladys, snapshot) {
  const accounts = snapshot.accounts.map((account) => {
    const ids = gladys.externalIds(ACCOUNT_TYPE, account.id);
    return {
      externalId: ids.device,
      name: account.description,
      kind: ACCOUNT_TYPE,
      currency: account.currency,
      balance: account.balance,
      states: [
        { device_feature_external_id: ids.feature(FEATURE.BALANCE), state: account.balance },
        {
          device_feature_external_id: ids.feature(FEATURE.TOTAL_BALANCE),
          state: account.total_balance,
        },
        {
          device_feature_external_id: ids.feature(FEATURE.SPEND_TODAY),
          state: account.spend_today,
        },
      ],
    };
  });
  const pots = snapshot.pots.map((pot) => {
    const ids = gladys.externalIds(POT_TYPE, pot.id);
    return {
      externalId: ids.device,
      name: pot.name,
      kind: POT_TYPE,
      currency: pot.currency,
      balance: pot.balance,
      states: [{ device_feature_external_id: ids.feature(FEATURE.BALANCE), state: pot.balance }],
    };
  });
  return [...accounts, ...pots];
}

/**
 * The Monzo state shared by every surface (poll, scene actions, widget): the
 * last snapshot, refreshed at most every `minAgeMs`, and the balance change
 * detection that fires the `balance_changed` scene trigger.
 */
export function createMonzoState(gladys, client) {
  let snapshot = { accounts: [], pots: [] };
  let fetchedAt = 0;
  let inflight = null;
  // external_id -> last known balance, to fire one event per change.
  const lastBalances = new Map();

  async function publishChanges() {
    for (const entry of listBalances(gladys, snapshot)) {
      const previous = lastBalances.get(entry.externalId);
      lastBalances.set(entry.externalId, entry.balance);
      // The first read is a baseline, not a change.
      if (previous !== undefined && previous !== entry.balance) {
        await gladys.publishSceneEvent('balance_changed', {
          device: entry.externalId,
          name: entry.name,
          kind: entry.kind,
          balance: entry.balance,
          previous_balance: previous,
          change: Math.round((entry.balance - previous) * 100) / 100,
          currency: entry.currency,
        });
      }
    }
  }

  /** Read Monzo (concurrent callers share one request). */
  function refresh() {
    inflight ??= (async () => {
      try {
        snapshot = await client.fetchSnapshot();
        fetchedAt = Date.now();
        await publishChanges();
        return snapshot;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  }

  async function get(minAgeMs = 0) {
    if (fetchedAt > 0 && Date.now() - fetchedAt < minAgeMs) {
      return snapshot;
    }
    return refresh();
  }

  return { refresh, get, current: () => snapshot };
}

/**
 * Create the `onPoll` dispatcher: refresh the snapshot at the interval the user
 * chose (`poll_frequency`, seconds), then publish the states of the polled
 * device. Resolves `false` when the poll was skipped.
 */
export function createPoller(gladys, state) {
  const lastReads = new Map();
  return async function pollDevice(device, config) {
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    // Several devices are polled in the same minute: one API read serves all.
    const snapshot = await state.get(POLL_TOLERANCE_MS * 2);
    const entry = listBalances(gladys, snapshot).find((e) => e.externalId === device.external_id);
    if (entry) {
      await gladys.publishStates(entry.states);
    }
    lastReads.set(device.external_id, now);
    return true;
  };
}
