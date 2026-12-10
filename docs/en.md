# Monzo

Monzo bank: balance of the account and savings pots

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Monzo** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Monzo only works for UK accounts and needs a (free) OAuth client:

1. On the [Monzo developer portal](https://developers.monzo.com), create a **confidential** OAuth client. Set its redirect URL to the one Gladys shows on the integration's Configuration tab.
2. Enter the **Client ID** and **Client secret** in Gladys and save.
3. Click **Connect**, sign in to Monzo, then **approve the access in the Monzo app** (strong customer authentication). Without this approval, Monzo refuses every read.
4. Use **Test the connection** to check, then start a scan to discover the devices.

The refresh interval (default 5 minutes, one minute minimum) sets how often balances are read. Tokens are renewed automatically; if Monzo asks you to approve again, click **Connect** once more.

## Usage

One device is created per open account (balance, balance including pots, spent today) and one per savings pot (balance). Amounts are in pounds sterling.

## Scenes and dashboards

- **Trigger "Balance changed"**: fires when the balance of an account or pot changes. Optional filter on one account or pot; variables: name, kind, balance, previous balance, change, currency.
- **Action "Refresh Monzo balances"**: reads Monzo right now (outputs: number of accounts and pots).
- **Action "Get a Monzo balance"**: outputs the balance and currency of an account or pot.
- **Widget "Monzo balances"**: the balance of every account and pot, with a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-monzo/issues).
