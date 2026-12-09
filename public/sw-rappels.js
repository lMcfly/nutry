/*
 * Rappels de Nutry dans le service worker (ADR 0017).
 *
 * Ce fichier est chargé par le service worker généré (workbox `importScripts`, voir
 * vite.config.ts). Il ne fait que deux choses, sans réseau et sans bibliothèque :
 *
 * 1. Periodic Background Sync (Chrome, PWA installée) : à l'événement `periodicsync`, lit
 *    dans la petite base `nutry-rappels` l'agenda écrit par l'app à sa dernière ouverture, et
 *    affiche la notification des rappels du jour qui n'ont pas encore été notifiés. Le
 *    navigateur choisit le moment (12 h au minimum, parfois jamais) : c'est un bonus.
 * 2. Clic sur la notification : ramène Nutry au premier plan.
 *
 * Le schéma de la base est celui de src/infrastructure/db/ReminderAgendaStore.ts ; le texte
 * regroupé reprend celui de src/application/usecases/reminders.ts (un test les compare).
 */
(function (scope) {
  'use strict';

  var DB_NAME = 'nutry-rappels';
  var STORE = 'kv';
  var TAG = 'nutry-rappels';

  function settle(request) {
    return new Promise(function (resolve, reject) {
      request.onsuccess = function () {
        resolve(request.result);
      };
      request.onerror = function () {
        reject(request.error);
      };
    });
  }

  function openDatabase(factory) {
    return new Promise(function (resolve, reject) {
      var request = factory.open(DB_NAME, 1);
      request.onupgradeneeded = function () {
        request.result.createObjectStore(STORE);
      };
      request.onsuccess = function () {
        resolve(request.result);
      };
      request.onerror = function () {
        reject(request.error);
      };
    });
  }

  function pad(value) {
    return value < 10 ? '0' + value : String(value);
  }

  /** Jour local `AAAA-MM-JJ`. */
  function localDay(now) {
    return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  }

  /** Rappels du jour dont l'heure est venue et qui n'ont pas encore été notifiés. */
  function dueItems(agenda, notified, now) {
    if (!agenda || !Array.isArray(agenda.items)) return [];
    var day = localDay(now);
    var minutes = now.getHours() * 60 + now.getMinutes();
    var already =
      notified && notified.day === day && Array.isArray(notified.ids) ? notified.ids : [];
    return agenda.items.filter(function (item) {
      return (
        item.date === day && item.notifyFromMinutes <= minutes && already.indexOf(item.id) === -1
      );
    });
  }

  /** Texte de la notification : le premier rappel, et le nombre des autres. */
  function notificationBody(items) {
    var others = items.length - 1;
    if (others <= 0) return items[0].text;
    return (
      items[0].text +
      ' (et ' +
      others +
      ' autre' +
      (others > 1 ? 's' : '') +
      ' rappel' +
      (others > 1 ? 's' : '') +
      ' du jour)'
    );
  }

  /** Affiche les rappels dus ; `true` si une notification a été montrée. */
  function showDue(factory, registration, now) {
    return openDatabase(factory).then(function (db) {
      return Promise.all([
        settle(db.transaction(STORE, 'readonly').objectStore(STORE).get('agenda')),
        settle(db.transaction(STORE, 'readonly').objectStore(STORE).get('notified')),
      ]).then(function (values) {
        var items = dueItems(values[0], values[1], now);
        if (items.length === 0) return false;
        var day = localDay(now);
        var known = values[1] && values[1].day === day ? values[1].ids : [];
        return registration
          .showNotification('Nutry', {
            body: notificationBody(items),
            tag: TAG,
            icon: 'icons/icon-192.png',
            lang: 'fr',
            data: { tab: items[0].tab },
          })
          .then(function () {
            var ids = known.concat(
              items.map(function (item) {
                return item.id;
              }),
            );
            return settle(
              db
                .transaction(STORE, 'readwrite')
                .objectStore(STORE)
                .put({ day: day, ids: ids }, 'notified'),
            );
          })
          .then(function () {
            return true;
          });
      });
    });
  }

  /** Ramène une fenêtre de Nutry au premier plan, ou en ouvre une sur l'onglet concerné. */
  function focusOrOpen(clientsApi, registration, tab) {
    return clientsApi.matchAll({ type: 'window', includeUncontrolled: true }).then(function (all) {
      if (all.length > 0 && all[0].focus) return all[0].focus();
      var target = registration.scope + (tab ? '#/' + tab : '');
      return clientsApi.openWindow(target);
    });
  }

  scope.NutryRappels = {
    TAG: TAG,
    localDay: localDay,
    dueItems: dueItems,
    notificationBody: notificationBody,
    showDue: showDue,
    focusOrOpen: focusOrOpen,
  };

  scope.addEventListener('periodicsync', function (event) {
    if (event.tag !== TAG) return;
    event.waitUntil(
      showDue(scope.indexedDB, scope.registration, new Date()).catch(function () {
        return false;
      }),
    );
  });

  scope.addEventListener('notificationclick', function (event) {
    event.notification.close();
    var data = event.notification.data;
    event.waitUntil(focusOrOpen(scope.clients, scope.registration, data && data.tab));
  });
})(self);
