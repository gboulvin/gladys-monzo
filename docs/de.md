# Monzo

Monzo-Bank: Kontostand und Sparziele (Pots) im Blick

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche **Monzo** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Monzo funktioniert nur mit britischen Konten und braucht einen (kostenlosen) OAuth-Client:

1. Erstelle im [Monzo-Entwicklerportal](https://developers.monzo.com) einen **vertraulichen** OAuth-Client. Als Weiterleitungs-URL trägst du die ein, die Gladys im Tab Konfiguration der Integration anzeigt.
2. Trage **Client-ID** und **Client-Secret** in Gladys ein und speichere.
3. Klicke auf **Verbinden**, melde dich bei Monzo an und **bestätige den Zugriff in der Monzo-App** (starke Kundenauthentifizierung). Ohne diese Bestätigung verweigert Monzo jeden Zugriff.
4. Prüfe mit **Verbindung testen** und starte dann die Gerätesuche.

Das Aktualisierungsintervall (Standard 5 Minuten, mindestens eine Minute) legt fest, wie oft die Salden gelesen werden. Die Tokens werden automatisch erneuert; verlangt Monzo eine neue Bestätigung, klicke erneut auf **Verbinden**.

## Verwendung

Für jedes offene Konto wird ein Gerät angelegt (Saldo, Saldo inklusive Pots, heute ausgegeben) und eines für jeden Pot (Saldo). Beträge sind in Pfund Sterling.

## Szenen und Dashboards

- **Auslöser „Saldo geändert“**: wird ausgelöst, wenn sich der Saldo eines Kontos oder Pots ändert. Optionaler Filter auf ein Konto oder einen Pot; Variablen: Name, Art, Saldo, vorheriger Saldo, Änderung, Währung.
- **Aktion „Monzo-Salden aktualisieren“**: liest Monzo sofort aus (Ausgaben: Anzahl Konten und Pots).
- **Aktion „Monzo-Saldo abrufen“**: liefert Saldo und Währung eines Kontos oder Pots.
- **Widget „Monzo-Salden“**: der Saldo jedes Kontos und Pots, mit Aktualisieren-Taste.

## Hilfe

Eine Frage oder ein Problem? Frage im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-monzo/issues).
