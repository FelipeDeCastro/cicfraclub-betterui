# author-support Specification

## Purpose
Provides an optional, completely offline way for users to support the extension's author via PIX ("buy me a coffee") without adding backend services, permissions, tracking, or clutter on song pages.

## ADDED Requirements

### Requirement: Offline static PIX BR Code generation
The extension SHALL generate valid static PIX BR Code (EMV QRCPS-MPM) payloads offline for the configured random PIX key (`d042103a-2c2b-47b9-9b04-71749695f391`), supporting both an open amount (no transaction amount field) and fixed suggested amounts (`5`, `10`, `20` BRL), each ending with a valid CRC16-CCITT checksum.

#### Scenario: Open amount payload
- **WHEN** the user selects the open amount option ("Livre")
- **THEN** the generated BR Code payload contains the PIX key, currency `986`, country `BR`, and a valid `6304` CRC16 checksum, with no transaction amount (`54`) field

#### Scenario: Suggested amount payload
- **WHEN** the user selects a suggested amount (such as `R$ 10`)
- **THEN** the generated BR Code payload includes tag `54` formatted as `10.00` and an updated valid `6304` CRC16 checksum

### Requirement: Local QR code rendering and Copia e Cola copy
For any selected amount option, the support panel SHALL render a scannable QR code locally without external requests and provide a button to copy the corresponding "PIX Copia e Cola" payload to the clipboard with visible confirmation feedback.

#### Scenario: Switching amounts updates QR and payload
- **WHEN** the user switches between `Livre`, `R$ 5`, `R$ 10`, and `R$ 20`
- **THEN** the displayed QR code updates immediately to encode the newly selected payload

#### Scenario: Copying the PIX code
- **WHEN** the user activates the copy button
- **THEN** the current "PIX Copia e Cola" payload is written to the clipboard and the button temporarily confirms the copy (e.g. "Copiado!")

### Requirement: Subtle support entry in the toolbar popup
The toolbar popup SHALL remain compact by default and include a subtle, secondary trigger near the author credit that expands or collapses the PIX support panel inline on demand.

#### Scenario: Collapsed by default
- **WHEN** the user opens the toolbar popup
- **THEN** the PIX QR code and amount selector are hidden until the user activates the support trigger

#### Scenario: Expanding and collapsing in the popup
- **WHEN** the user activates the support trigger in the popup
- **THEN** the inline PIX support panel opens (and closes again if activated a second time)

### Requirement: Support entry in the "Novidades" footer
The "Novidades" page footer SHALL offer the same optional PIX support trigger alongside the Chrome Web Store review link, revealing the QR code and Copia e Cola panel on demand.

#### Scenario: Opening PIX support on the "Novidades" page
- **WHEN** the user activates the support trigger in the "Novidades" footer
- **THEN** the PIX support panel becomes visible with amount options, QR code, and copy action

### Requirement: Documentation and store listing parity
The project `README.md` and Chrome Web Store listing copy (`store/listing.pt_BR.md`, `store/listing.en.md`) SHALL mention that the extension is free and accepts optional PIX support, with `README.md` including a static open-amount PIX QR image and Copia e Cola / key.

#### Scenario: Reading README or store listing
- **WHEN** a user views `README.md` or the Chrome Web Store listing copy
- **THEN** optional PIX support is clearly described without claiming any paid features or subscriptions

### Requirement: Zero cost, zero permissions, and zero song-page intrusion
The PIX support feature SHALL require no new Chrome permissions, SHALL make no network requests, SHALL store no payment or analytics data, and SHALL NOT inject any support UI onto Cifra Club song pages.

#### Scenario: Visiting a Cifra Club song page
- **WHEN** the user opens or navigates between songs on `cifraclub.com.br` or `cifraclub.com`
- **THEN** no PIX banner, button, or card is injected onto the song page
