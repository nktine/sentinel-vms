# SENTINEL VMS

Vidéosurveillance professionnelle dans Home Assistant : direct instantané, relecture synchronisée, détection avec zones et lignes de passage, analyse IA, coffre-fort vidéo, copie S3 / SFTP, sur PC, tablette et téléphone.

Présentation complète et captures : <https://github.com/nktine/sentinel-vms>

## Prérequis

- **Home Assistant OS ou Supervised**, machine aarch64 (Raspberry Pi 5 conseillé) ou amd64.
- Caméras de toutes marques accessibles en **RTSP** sur le réseau local (**ONVIF** conseillé pour l'ajout automatique).
- **SSD** recommandé pour l'enregistrement continu (environ 21 Go par jour et par caméra à 2 Mbit/s).
- Recommandé :
  - l'intégration de la caméra (**Imou** ou **Reolink**), pour l'orientation, la confidentialité, les détections, la sirène et la maintenance ;
  - **go2rtc** avec la carte **WebRTC Camera** (HACS), pour le direct instantané.
- Facultatif :
  - une entité **`ai_task`**, pour l'analyse IA ;
  - l'application mobile Home Assistant, pour les notifications avec image.

## Premier démarrage

1. Démarrez l'application, puis ouvrez **SENTINEL** dans la barre latérale.
2. **Réglages → Caméras → ⌕ Rechercher** : SENTINEL trouve les caméras du réseau ; saisissez leur mot de passe et touchez **Ajouter** (les adresses des flux sont lues par ONVIF).
3. **✦ Tout configurer** : SENTINEL associe chaque caméra à son appareil Home Assistant et reprend ce qui existe déjà (personnes, mode invités, alarme, téléphones, moteurs IA, flux go2rtc).
4. Pour chaque caméra, vérifiez l'adresse IP et le mot de passe, puis touchez **Tester la connexion**.
5. Choisissez l'**enregistrement** : continu, sur mouvement ou désactivé.
6. Facultatif : **Zones et lignes** pour la détection intégrée (zones surveillées, masques, lignes de passage).
7. Réglez **Détection et IA**, puis **Stockage** (durées de conservation, code du coffre-fort).

## Recherche IA

Événements → barre **✦ Rechercher avec l'IA** : tapez ce que vous cherchez en langage courant (« personne avec un pull bleu », « camionnette blanche ce matin », « quelqu'un avec un sac à dos hier soir sur le jardin »).
- L'IA choisie dans **Détection et IA** comprend la phrase (tenue, couleurs, caméra, période), puis SENTINEL compare avec le **signalement** noté à chaque détection analysée. Aucun modèle ne tourne sur la machine.
- Résultats : **✦ Correspond** (tout dans la même description), **Possible** (tout est présent mais réparti, ex. « pull rouge, jean bleu »), **Partiel**.
- Seules les détections **analysées par l'IA** sont cherchables, pas l'enregistrement continu. Les anciennes détections sans signalement peuvent être analysées après coup (bouton sous la barre de recherche, un appel IA par détection, tant que leurs images sont conservées).
- **La nuit**, en vision infrarouge, les couleurs ne sont pas fiables : ces résultats sont marqués ☾.
- Sans IA joignable, la recherche se fait par mots-clés.

## Détection intégrée

Réglages → Caméras → **✎ Zones et lignes** : SENTINEL analyse lui-même l'image (5 images/s en basse définition), sans capteur.
- **Zone** : seule cette partie est surveillée. **Masque** : partie ignorée. **Ligne** : un incident « Passage » quand quelque chose la franchit.
- Cliquez pour poser les points, puis « Terminer la forme » (ou cliquez sur le premier point). Une ligne se pose en deux clics.
- Réglez la sensibilité avec la jauge d'activité en direct. L'état est publié dans `binary_sensor.sentinel_<caméra>_mouvement`.

## Stockage et copie distante

Réglages → **Stockage** :
- **Automatique** (par défaut) : 1) le **disque dur USB** branché sur le Pi (Home Assistant OS ne le monte pas : SENTINEL le monte lui-même ; ext4, exFAT, NTFS… ; après l'avoir branché, redémarrez l'application SENTINEL) ; 2) sinon la **carte SD insérée dans le Raspberry Pi** (Home Assistant ne la monte pas : SENTINEL la monte lui-même, jamais la carte de démarrage de Home Assistant) ; 3) sinon le **secours** : pause (rien sur le disque de Home Assistant) ou disque de Home Assistant. Bascule automatique au branchement / retrait, notée dans le journal ;
- **rotation** : quand l'espace libre passe sous le minimum (10 % par défaut), les plus anciennes vidéos sont effacées pour laisser la place aux nouvelles ; les 6 dernières heures, les détections et le coffre-fort ne sont jamais touchés. Sur le disque de Home Assistant, 20 % restent toujours libres et l'enregistrement se suspend s'il n'y a plus rien à effacer. « Garder les enregistrements : 0 jour » = remplir le disque puis tourner en boucle ;
- **cartes SD Reolink** : SENTINEL vérifie toutes les 6 h (ou avec « Vérifier maintenant ») que la caméra écrase ses plus anciens enregistrements quand la carte est pleine, et l'active si besoin (adresse et identifiants de la caméra requis) ;
- ou un **dossier choisi** dans `/media` : **NAS** ajouté dans Paramètres → Système → Stockage → Ajouter un stockage réseau (usage « Média ») ;
- secondes gardées avant et après chaque mouvement (caméras « sur mouvement ») ;
- **copie distante S3** (`https://s3.<région>.amazonaws.com/<bucket>/<dossier>`, ou l'adresse de Backblaze, Wasabi, MinIO…) ou **SFTP** (`sftp://nas.local/volume1/sentinel`) : détections et coffre-fort, ou tout ; boutons **Tester** et **Copier maintenant**.

## Affichage

- **Mur** (ou touche W) dans Direct : toutes les caméras en plein écran avec l'heure.
- Bouton en bas de la barre latérale : thème **sombre**, **clair** ou **automatique**.
- Relecture : **⧉** (ou M) affiche les autres caméras synchronisées ; **⬇** exporte un passage en MP4.

## Automatisations

**Réglages → Automatisations** : SENTINEL peut assurer la détection avec analyse IA et notification, la fin du mode nuit au lever du soleil et la vie privée des caméras. Si Home Assistant a déjà une automatisation équivalente, SENTINEL la signale et propose de la mettre en pause (réactivable au même endroit).

## Carte pour le tableau de bord

1. **Paramètres → Tableaux de bord → ⋮ → Ressources** : ajoutez `/local/sentinel/sentinel-vms-card.js?v=1.0.0` (Module JavaScript).
2. **Modifier le tableau de bord → Ajouter une carte → SENTINEL VMS** : choisissez **Carte** (direct, détections, raccourcis) ou **Application complète**.

## Coffre-fort

- Dans **Relecture**, le bouton 🔒 copie un passage de 30 s à 1 h.
- Dans une **détection**, « Mettre au coffre-fort » copie son clip.
- Ces vidéos ne sont jamais effacées par la durée de conservation.
- Un code facultatif de 4 à 8 chiffres les protège (Réglages → Stockage).

## Données

| Données | Emplacement | Conservation |
|---|---|---|
| Enregistrement | disque USB (`sentinel/` à la racine du disque), carte SD du Pi (`sentinel/`), dossier de `/media` (NAS), ou `/data/recordings` | 0 (jusqu'à disque plein) à 365 jours, avec rotation |
| Copie distante | S3 ou SFTP | 1 à 365 jours |
| Détections | `/data/events` | 1 à 365 jours |
| Coffre-fort | `/data/vault` | jusqu'à suppression manuelle |

Les sauvegardes de Home Assistant incluent les détections, le coffre-fort et les réglages ; les enregistrements, flux et exports en sont exclus (trop volumineux).

## Dépannage

- **Le direct met quelques secondes à apparaître** : choisissez les flux go2rtc de la caméra (Réglages → Caméras, étape 2).
- **« Enregistrement continu : Arrêté »** : la caméra est en vie privée ou l'option n'est pas activée.
- **Pas d'image HD sur PC** : le flux HD est sans doute en H.265 ; SENTINEL affiche alors le flux léger.
- **La recherche ne trouve pas une caméra** : indiquez le réseau (ex. `192.168.1.0/24`) ; vérifiez que l'ONVIF est activé dans l'appli de la caméra, ou ajoutez-la à la main.
- **Pas d'analyse IA** : vérifiez qu'une entité `ai_task` est choisie dans Réglages → Détection et IA.
