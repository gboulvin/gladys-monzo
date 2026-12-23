import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import { MonzoAuthError, buildAuthorizeUrl, createMonzoClient, toMajor } from '../src/monzo.js';
import {
  buildDiscoveredDevices,
  createMonzoState,
  createPoller,
  listBalances,
} from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { BALANCES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

// A fake Monzo API: no network in the tests. `data` can be edited per test.
function fakeMonzo(data) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    const { pathname, searchParams } = new URL(url);
    calls.push({ pathname, options });
    if (pathname === '/oauth2/token') {
      return json({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 });
    }
    if (pathname === '/accounts') {
      return json({ accounts: data.accounts });
    }
    if (pathname === '/balance') {
      return json(data.balances[searchParams.get('account_id')]);
    }
    if (pathname === '/pots') {
      return json({ pots: data.pots });
    }
    return json({}, 404);
  };
  return { fetchImpl, calls };
}

const baseData = () => ({
  accounts: [
    { id: 'acc_1', description: 'Personal', type: 'uk_retail', closed: false },
    { id: 'acc_old', description: 'Old', type: 'uk_retail', closed: true },
  ],
  balances: {
    acc_1: { balance: 12345, total_balance: 52345, currency: 'GBP', spend_today: -250 },
  },
  pots: [
    { id: 'pot_1', name: 'Holidays', balance: 40000, currency: 'GBP', deleted: false },
    { id: 'pot_2', name: 'Gone', balance: 1, currency: 'GBP', deleted: true },
  ],
});

function setup(data = baseData(), configOverrides = {}) {
  const gladys = createFakeGladys();
  const config = normalizeConfig({
    client_id: 'id',
    client_secret: 'secret',
    access_token: 'access',
    refresh_token: 'refresh',
    token_expires_at: Date.now() + 3600 * 1000,
    ...configOverrides,
  });
  const api = fakeMonzo(data);
  const client = createMonzoClient(gladys, () => config, api.fetchImpl);
  const state = createMonzoState(gladys, client);
  return { gladys, config, api, client, state, data };
}

test('amounts are converted from pence to pounds', () => {
  assert.equal(toMajor(12345), 123.45);
  assert.equal(toMajor(-250), -2.5);
  assert.equal(toMajor(undefined), 0);
});

test('the authorize URL carries the client, redirect and state', () => {
  const url = new URL(buildAuthorizeUrl('cid', 'https://gladys/cb', 'st'));
  assert.equal(url.origin, 'https://auth.monzo.com');
  assert.equal(url.searchParams.get('client_id'), 'cid');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://gladys/cb');
  assert.equal(url.searchParams.get('state'), 'st');
});

test('the snapshot skips closed accounts and deleted pots', async () => {
  const { client } = setup();
  const snapshot = await client.fetchSnapshot();
  assert.deepEqual(
    snapshot.accounts.map((a) => [a.id, a.balance, a.total_balance, a.spend_today]),
    [['acc_1', 123.45, 523.45, -2.5]],
  );
  assert.deepEqual(
    snapshot.pots.map((p) => [p.id, p.balance]),
    [['pot_1', 400]],
  );
});

test('the access token is refreshed when it is about to expire, and saved', async () => {
  const { gladys, api, client, config } = setup(baseData(), { token_expires_at: Date.now() });
  await client.fetchSnapshot();
  assert.equal(api.calls[0].pathname, '/oauth2/token');
  assert.equal(api.calls[1].options.headers.Authorization, 'Bearer new-access');
  assert.equal(config.refresh_token, 'new-refresh');
  assert.equal(gladys.fake.config.refresh_token, 'new-refresh');
});

test('every request carries a deadline, so a silent server cannot block the integration', async () => {
  const { api, client } = setup(baseData(), { token_expires_at: Date.now() });
  await client.fetchSnapshot();
  assert.ok(api.calls.length >= 4);
  for (const call of api.calls) {
    assert.ok(call.options.signal instanceof AbortSignal, call.pathname);
  }
});

test('a missing token or a refused access is an authentication error', async () => {
  const { client } = setup(baseData(), { access_token: undefined });
  await assert.rejects(client.fetchSnapshot(), MonzoAuthError);

  const gladys = createFakeGladys();
  const config = normalizeConfig({ access_token: 'a', token_expires_at: Date.now() + 1e7 });
  const refused = createMonzoClient(
    gladys,
    () => config,
    async () => json({}, 403),
  );
  await assert.rejects(refused.fetchSnapshot(), MonzoAuthError);
});

test('Gladys accepts the discovery payload: one device per account and pot', async () => {
  const { gladys, state } = setup();
  const devices = buildDiscoveredDevices(gladys, await state.refresh());
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  const account = devices.find((d) => d.external_id.includes('acc_1'));
  assert.equal(account.features.length, 3);
  for (const device of devices) {
    for (const feature of device.features) {
      assert.ok(feature.min < feature.max);
      assert.equal(feature.read_only, true);
      assert.equal(feature.has_feedback, false);
    }
  }
});

test('the poller publishes the states of the device and honours the interval', async () => {
  const { gladys, state, config } = setup();
  const poll = createPoller(gladys, state);
  const [accountDevice] = buildDiscoveredDevices(gladys, await state.refresh());
  assert.equal(await poll(accountDevice, config), true);
  assert.equal(gladys.fake.lastState(`${accountDevice.external_id}:balance`), 123.45);
  assert.equal(gladys.fake.lastState(`${accountDevice.external_id}:total-balance`), 523.45);
  assert.equal(gladys.fake.lastState(`${accountDevice.external_id}:spend-today`), -2.5);
  // Polled again right away: skipped, the interval is 300 s.
  assert.equal(await poll(accountDevice, config), false);
});

test('a balance change fires one balance_changed event, the first read none', async () => {
  const { gladys, state, data } = setup();
  await state.refresh();
  assert.deepEqual(gladys.fake.sceneEvents, []);
  data.balances.acc_1.balance = 10000;
  await state.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, 'balance_changed');
  assert.equal(event.data.previous_balance, 123.45);
  assert.equal(event.data.balance, 100);
  assert.equal(event.data.change, -23.45);
  assert.equal(event.data.name, 'Personal');
  // Nothing changed: no new event.
  await state.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('scene action refresh_balances reads Monzo and publishes the states', async () => {
  const { gladys, state } = setup();
  const result = await SCENE_ACTIONS.refresh_balances(gladys, { fields: {}, state });
  assert.deepEqual(result, { accounts: 1, pots: 1 });
  assert.ok(gladys.fake.states.length >= 4);
});

test('scene action get_balance returns the balance and currency of a device', async () => {
  const { gladys, state } = setup();
  const [pot] = listBalances(gladys, await state.refresh()).filter((e) => e.kind === 'pot');
  assert.deepEqual(
    await SCENE_ACTIONS.get_balance(gladys, { fields: { device: pot.externalId }, state }),
    {
      balance: 400,
      currency: 'GBP',
    },
  );
  await assert.rejects(SCENE_ACTIONS.get_balance(gladys, { fields: { device: 'nope' }, state }));
});

test('the widget content is valid and lists accounts and pots', async () => {
  const { gladys, state } = setup();
  const content = await WIDGETS[BALANCES_WIDGET].get(gladys, { state });
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.deepEqual(
    status.items.map((i) => i.value),
    ['£123.45', '£400.00'],
  );
});

test('the widget explains itself when Monzo is unreachable or empty', async () => {
  const { gladys } = setup();
  const failing = {
    get: async () => {
      throw new Error('down');
    },
  };
  const down = await WIDGETS[BALANCES_WIDGET].get(gladys, { state: failing });
  assert.deepEqual(validateWidgetContent(down), []);
  const empty = setup({ accounts: [], balances: {}, pots: [] });
  const none = await WIDGETS[BALANCES_WIDGET].get(empty.gladys, { state: empty.state });
  assert.deepEqual(validateWidgetContent(none), []);
});

test('the widget refresh button refreshes and toasts; unknown actions throw', async () => {
  const { gladys, state } = setup();
  const toast = await WIDGETS[BALANCES_WIDGET].action(gladys, { actionKey: 'refresh', state });
  assert.ok(toast.en && toast.fr && toast.de && toast.es);
  await assert.rejects(WIDGETS[BALANCES_WIDGET].action(gladys, { actionKey: 'x', state }));
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, [BALANCES_WIDGET]);
});

test('normalizeConfig applies the defaults and trims the credentials', () => {
  const config = normalizeConfig({ client_id: ' id ', poll_frequency: 'abc' });
  assert.equal(config.client_id, 'id');
  assert.equal(config.client_secret, '');
  assert.equal(config.poll_frequency, 300);
});
