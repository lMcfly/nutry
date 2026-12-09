# ADR 0017 — Rappels sans serveur

- Statut : accepté
- Date : 2026-12-09
- Complète : ADR 0001 (couches), 0009 (réglages et sauvegarde), 0010 (textes), 0013 (sans scroll)

## Contexte

La personne veut des rappels, à condition de les autoriser : les jours de séance, pour préparer
un repas (sortir un plat du congélateur, tremper des légumineuses), pour les courses.

Nutry n'a **aucun serveur et aucun compte** (ADR 0002). Une PWA ne peut donc pas recevoir de
notification « push » : il n'existe pas de planification locale fiable.

- L'API _Notification Triggers_ (notifications planifiées) a été abandonnée par Chrome.
- _Periodic Background Sync_ n'existe que sur Chrome et Edge, pour une PWA **installée**, à un
  intervalle que le navigateur choisit (12 h au minimum, parfois jamais, selon l'usage de l'app).
- Sur iPhone, `Notification` n'existe que dans une PWA ajoutée à l'écran d'accueil, sans
  Periodic Background Sync.

Il faut donc une solution honnête : une base **fiable**, et des bonus clairement présentés
comme tels.

## Décision

Trois niveaux, du plus fiable au moins fiable. Tout est **désactivé par défaut** ; rien n'est
demandé ni affiché sans un choix explicite.

### 1. Export calendrier `.ics` (solution principale)

- Bouton « Ajouter à mon agenda » (Moi › Réglages › Rappels). Le fichier `nutry-rappels.ics`
  est produit **sur l'appareil** et ouvert par l'agenda du téléphone : par
  `navigator.share({ files })` quand le navigateur l'accepte (iOS, Android), sinon par un
  téléchargement local (`<a download>`, même `FileSaver` que la sauvegarde). Si le partage est
  refusé (geste expiré), repli sur le téléchargement ; s'il est annulé, rien d'autre ne se passe.
- Contenu : les séances de la semaine non terminées (heure choisie, alarme **30 min avant**),
  la préparation des repas **la veille au soir** (plat dont une étape demande de décongeler,
  de tremper, de mariner ou de préparer « la veille »), les courses le jour choisi. Seuls les
  rappels d'aujourd'hui et des jours suivants sont exportés ; la semaine en cours seulement.
- `domain/reminders/ics.ts` : fonction pure `buildIcs(events, now)`, conforme à la RFC 5545 :
  échappement (`\`, `;`, `,`, sauts de ligne), lignes **CRLF** pliées à **75 octets UTF-8**
  (suite comptée dans les 75, jamais au milieu d'un caractère), `VERSION`, `PRODID`,
  `DTSTAMP` en UTC (fourni par le port `Clock`), `VALARM` `DISPLAY` avec `TRIGGER` relatif.
- **Heures flottantes** (sans `Z`, sans `TZID`) plutôt que `VTIMEZONE` : « 18 h 30 » est l'heure
  du lieu où se trouve l'appareil, ce qui est voulu pour un rappel de vie quotidienne ; aucune
  table de règles d'heure d'été à maintenir ni à se tromper dessus. Limite : un fichier ouvert
  dans un autre fuseau décale l'heure absolue, mais pas l'heure affichée.
- **UID stables** (`<type>-<jour>-<id>@nutry.local`) : réimporter le fichier met à jour les
  rappels déjà présents au lieu de les dupliquer.
- Tests : `domain/testing/ics.ts` est un analyseur maison qui **refuse** tout écart (fins de
  ligne, longueur, imbrication, propriétés obligatoires, échappements invalides, UID en double)
  et relit les textes ; propriétés testées sur ASCII, accents, emoji, longues lignes.

### 2. Rappels dans l'app

À l'ouverture de l'onglet concerné, un bandeau doux (`ReminderBanner`) : « Séance prévue
aujourd'hui : … » (Sport), « Pense à sortir du congélateur : … » et « C'est le jour des
courses » (Semaine). Masquable pour la journée (stockage d'appareil, jamais sauvegardé). Deux
rappels au plus, pour que l'écran tienne sans scroll (ADR 0013).

### 3. Notifications système (bonus, amélioration progressive)

- `Notification.requestPermission()` n'est appelé que dans le gestionnaire du clic sur
  « Activer les notifications » (jamais au chargement). Le réglage `reminders.notifications`
  garde le choix ; l'état réel de l'autorisation est relu à chaque fois.
- **À l'ouverture de l'app et au retour au premier plan** (`visibilitychange`), si un rappel du
  jour est dû (heure atteinte, moins l'alarme) et pas encore notifié, `showNotification` du
  service worker l'affiche (repli `new Notification` sans service worker). Une seule fois par
  rappel et par jour. C'est le chemin qui marche partout où l'API existe.
- **Periodic Background Sync**, si disponible et si l'app est installée : l'abonnement
  (`minInterval` 12 h, étiquette `nutry-rappels`) est créé à l'activation. L'app écrit à chaque
  ouverture, dans une petite base IndexedDB à part (`nutry-rappels`, port `ReminderAgendaStore`),
  les rappels à venir ; à l'événement `periodicsync`, le service worker lit cette base et affiche
  ce qui est dû. Sans garantie : le navigateur décide du moment, et parfois ne le déclenche pas.
- **Service worker** : `vite-plugin-pwa` est en `generateSW` (`registerType: 'prompt'`). Plutôt que
  de passer en `injectManifest` (réécriture du précache et du cache d'exécution, risque de
  régression du hors-ligne), le code ajouté est un fichier plain JS, `public/sw-rappels.js`,
  chargé par `workbox.importScripts`. Même origine : conforme à `worker-src 'self'`. Aucun
  réseau, aucune bibliothèque ; ESLint le lit avec les globals du service worker. Un test l'exécute
  contre `fake-indexeddb` avec le même magasin que l'app (contrat de schéma).
- **CSP** : inchangée. `Notification` et `periodicSync` ne passent pas par la CSP ; aucune
  connexion sortante n'est ajoutée (`connect-src 'self'`).
- L'écran explique, selon l'appareil (`notificationGuidance`), ce qui marche : notifications
  absentes, bloquées, à l'ouverture seulement, ou aussi en arrière-plan (« sans garantie »). Le
  texte fixe rappelle : « Sur iPhone, ajoute les rappels à ton agenda ».

### 4. Réglages et sauvegarde

- `UserSettings.reminders?: ReminderSettings` (types, heures `HH:MM`, jour des courses,
  notifications), **champ optionnel** : pas de nouvelle version de schéma ni de migration. Une
  sauvegarde sans ce champ reste valide (rappels désactivés) ; le schéma Zod valide les heures
  et le jour. Les rappels sont donc exportés et importés avec la sauvegarde.
- Propres à l'appareil, **non sauvegardés** : l'agenda lu par le service worker, les rappels
  déjà notifiés, les rappels masqués aujourd'hui, l'abonnement Periodic Background Sync.
  « Tout effacer » les efface (agenda et abonnement compris). Après une importation, l'app
  reconstruit l'agenda à sa prochaine ouverture.

### Couches

- `domain/reminders` : réglages, construction des rappels (`buildReminders`), détection des plats
  à préparer (`mealPrepNeed`), `.ics`, textes (ADR 0010). Aucune dépendance.
- `application/usecases/reminders.ts` : réglages, rappels du jour, export, notifications ; reçoit
  menu et programme par injection (`getCurrentPlan`, `getTrainingWeek`), sans toucher à leur code.
- Ports : `SystemNotifier`, `ReminderAgendaStore`, `FileSharer` (facultatifs dans `AppPorts` : sans
  eux, le téléchargement de l'`.ics` fonctionne). Adaptateurs dans `infrastructure/notifications`,
  `infrastructure/db/ReminderAgendaStore.ts` (IndexedDB brute, hors Dexie : le service worker ne
  charge aucune bibliothèque) et `infrastructure/share/NavigatorFileSharer.ts`.

## Limites par plateforme

| Plateforme                      | Agenda `.ics`              | Bandeau dans l'app | Notification à l'ouverture      | En arrière-plan                  |
| ------------------------------- | -------------------------- | ------------------ | ------------------------------- | -------------------------------- |
| iPhone (Safari, PWA installée)  | oui (partage, puis Agenda) | oui                | PWA installée seulement (16.4+) | non                              |
| iPhone (Safari, onglet)         | oui                        | oui                | non (`Notification` absente)    | non                              |
| Android (Chrome, PWA installée) | oui (partage ou fichier)   | oui                | oui                             | parfois (Periodic Sync, 12 h+)   |
| Android (Chrome, onglet)        | oui                        | oui                | oui                             | non                              |
| Ordinateur (Chrome, Edge)       | oui (fichier, à importer)  | oui                | oui                             | PWA installée seulement, parfois |
| Firefox, Safari bureau          | oui (fichier)              | oui                | selon le navigateur             | non                              |

Le fichier couvre la semaine en cours : il faut le rajouter quand le menu change (sans doublon
grâce aux UID). Un rappel d'agenda ne sait pas qu'une séance a été faite entre-temps.

## Conséquences

- Rien ne quitte l'appareil : le fichier `.ics` est local, aucune requête réseau n'est ajoutée.
- Ajouter un type de rappel : un champ de `ReminderSettings` (+ schéma Zod), un cas dans
  `buildReminders`, un interrupteur dans `RemindersSection`.
- Passer un jour à `injectManifest` (autre besoin de service worker) permettrait d'écrire ce code
  en TypeScript testé ; `public/sw-rappels.js` serait alors déplacé sans changer de contrat.
