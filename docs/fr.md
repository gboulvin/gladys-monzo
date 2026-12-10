# Monzo

Monzo : solde du compte et des cagnottes d'épargne

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Monzo** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Monzo ne fonctionne que pour les comptes britanniques et demande un client OAuth (gratuit) :

1. Sur le [portail développeur Monzo](https://developers.monzo.com), créez un client OAuth **confidentiel**. Son URL de redirection est celle affichée par Gladys dans l'onglet Configuration de l'intégration.
2. Saisissez l'**identifiant client** et le **secret client** dans Gladys, puis enregistrez.
3. Cliquez sur **Connecter**, identifiez-vous chez Monzo, puis **validez l'accès dans l'application Monzo** (authentification forte). Sans cette validation, Monzo refuse toute lecture.
4. Utilisez **Tester la connexion** pour vérifier, puis lancez une recherche d'appareils.

L'intervalle de rafraîchissement (5 minutes par défaut, une minute minimum) règle la fréquence de lecture des soldes. Les jetons sont renouvelés automatiquement ; si Monzo demande une nouvelle validation, cliquez à nouveau sur **Connecter**.

## Utilisation

Un appareil est créé par compte ouvert (solde, solde cagnottes comprises, dépensé aujourd'hui) et un par cagnotte (solde). Les montants sont en livres sterling.

## Scènes et tableaux de bord

- **Déclencheur « Solde modifié »** : se déclenche quand le solde d'un compte ou d'une cagnotte change. Filtre facultatif sur un compte ou une cagnotte ; variables : nom, type, solde, solde précédent, variation, devise.
- **Action « Rafraîchir les soldes Monzo »** : lit Monzo tout de suite (sorties : nombre de comptes et de cagnottes).
- **Action « Lire un solde Monzo »** : renvoie le solde et la devise d'un compte ou d'une cagnotte.
- **Widget « Soldes Monzo »** : le solde de chaque compte et cagnotte, avec un bouton de rafraîchissement.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-monzo/issues).
