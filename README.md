# SENTINEL VMS

Application de vidéosurveillance légère et autonome pour Home Assistant OS (Raspberry Pi 5 ARM64 et amd64). Elle reprend toutes les fonctions de la vue Vidéo FariCasa : direct HD/SD, pilotage des caméras Imou, détections avec analyse IA, relecture, suppression des clips, maintenance, affichage sur la TV et vie privée. Elle ajoute aussi une carte Lovelace pour le tableau de bord.

## Fonctions (version 0.4.0)

### Direct et pilotage
- Mosaïque en direct avec filtre par caméra et qualité Auto / HD / SD. En mode Auto, la mosaïque est en SD et une caméra seule passe en HD.
- Flux HLS fMP4 sans transcodage. Le H.265 est étiqueté `hvc1` pour la lecture MSE (Chrome) ou native (Safari). Si le navigateur ne lit pas le H.265, la caméra repasse en SD.
- Une seule session HD par caméra. Les flux inactifs sont arrêtés au bout de 45 s, et le flux SD peut être préchauffé pour une première image immédiate.
- Pastille de mouvement (« Mouvement » ou « il y a 6 h ») et contour lumineux de la tuile pendant un mouvement.
- Orientation PTZ par flèches, mode « Viser » (on touche un point de l'image) et positions enregistrées Imou.
- Zoom numérique de 1× à 6× : molette, pincement, double-tap, déplacement en glissant.
- Actions sur chaque tuile : capture, enregistrement manuel de 30 s, relecture à l'instant, plein écran.
- Réglages Imou depuis la caméra agrandie : interrupteurs (détection humaine, animaux, bruit anormal, sirène, projecteur, WDR…) et vision nocturne au choix direct.
- Raccourcis Home Assistant : mode invités, projecteur, sirène, alarme, vie privée…
- Raccourcis clavier : D / E / R / M pour changer de vue, flèches = PTZ, + / − / 0 = zoom, V = viser, F = plein écran, Échap.

### Détections, analyse IA, relecture
- Un mouvement Home Assistant (binary_sensor Imou) ouvre un **incident**. Les mouvements rapprochés sont regroupés selon un délai réglable, 90 s par défaut.
- Pour chaque incident : 3 images et un clip pris sur le flux SD déjà ouvert. Cela évite une connexion de plus à la caméra et garde environ 2 s d'images avant le mouvement.
- Analyse IA via `ai_task.generate_data`, avec plusieurs moteurs pris dans l'ordre (le suivant sert de secours).
  - Contexte fourni à l'IA : heure, jour ou nuit, présence, invités, alarme et décor habituel de la pièce.
  - Résultat structuré : personne, nombre, catégorie, action, visage, objets, niveau (info / attention / alerte), raison, résumé et détail.
- Notifications avec image, déclenchées en absence, la nuit ou en cas d'alerte (règle réglable). Les alertes sont envoyées en priorité haute (« time-sensitive »).
- Vue Événements : filtres par caméra, catégorie, niveau et jour.
- Visionneuse d'événement : image ou clip, navigation ← →, Réanalyser, Relecture à cet instant, téléchargement du clip, image HD.
- **Suppression** d'un événement, ou de tous les clips du jour (option : une seule caméra), toujours confirmée par un second appui.
- Relecture de l'enregistrement continu sur une frise de 24 h avec marqueurs d'événements. Clavier : ±10 s, et Maj + ← → pour passer à l'événement précédent ou suivant.

### Maintenance, TV, vie privée, invités
- Maintenance par caméra : état, carte SD (alerte au-delà de 85 %), codec HD/SD, vérification du codec, synchronisation de l'heure, redémarrage (double appui).
- Côté serveur : stockage libre, FFmpeg, Home Assistant, flux actifs et journal technique.
- « Afficher sur la TV » : allume la TV si besoin, bascule sur l'entrée HDMI de l'enregistreur Imou, vérifie la source et renvoie la commande une fois si besoin.
- Vie privée :
  - Une caméra masquée n'a ni flux, ni enregistrement, ni analyse.
  - Le bouton « Afficher l'image » lève le masque.
  - Règle automatique facultative : masquage quand tous les occupants sont présents. En veille de nuit (téléphones en charge, soleil couché, TV éteinte depuis N minutes), les caméras restent actives.
- Mode invités : quand l'entité choisie est allumée, seuls le direct et l'orientation restent accessibles. Il n'y a plus ni relecture, ni réglages, ni suppression, ni médias.

## Carte Lovelace

Au démarrage, l'application copie la carte dans `/config/www/sentinel/`. Pour l'utiliser :

1. **Paramètres → Tableaux de bord → ⋮ → Ressources → Ajouter**.
   - URL : `/local/sentinel/sentinel-vms-card.js?v=0.4.0`
   - Type : *Module JavaScript*
2. Ajoute une carte manuelle :

```yaml
type: custom:sentinel-vms-card
title: Caméras
quality: sd            # sd (léger) ou hd
cameras: [rex3d, cruiser2]   # facultatif : ordre et sélection
show_events: true
show_shortcuts: true
```

Ce que fait la carte :
- Mosaïque en direct avec pastilles de mouvement et contour lumineux.
- Masque de vie privée avec bouton « Afficher l'image ».
- Au toucher, la caméra s'ouvre en HD avec l'orientation et les positions.
- Dernières détections avec l'analyse IA, et suppression par double appui.
- Raccourcis, bouton TV et bouton d'ouverture de l'application complète.

La carte passe par l'Ingress de Home Assistant : elle demande un compte administrateur.

## Installation / mise à jour

1. Dans Home Assistant, ouvre **Paramètres → Applications**, actualise le dépôt SENTINEL VMS et mets à jour vers 0.4.0.
2. Démarre SENTINEL et ouvre son interface.
3. Dans **Réglages → Caméras**, pour chaque caméra :
   - Saisis l'adresse IP, l'identifiant, le mot de passe, le flux principal (HD) et le sous-flux (SD).
   - Clique **Tester la connexion** : le codec HD et SD est mémorisé.
   - Dans *Entités Home Assistant*, saisis le préfixe des entités Imou (par ex. `salon_rex_3d`), clique **Détecter**, vérifie la correspondance proposée, puis **Enregistrer**.
   - Décris le décor habituel de la scène, pour améliorer l'analyse IA.
4. Dans **Réglages → Détection et IA**, choisis les moteurs (`ai_task.…`), le moment de l'analyse et les services de notification.
5. Dans **Réglages → Maison, TV et raccourcis**, renseigne les occupants (`person.*`), le mode invités, l'alarme, la TV (lecteur, télécommande, commande `TV_INPUT_HDMI_3`) et les raccourcis.
6. Dans **Réglages → Vie privée**, laisse la règle automatique désactivée si une automatisation Home Assistant gère déjà le masquage.

Exemples de chemins RTSP Imou :
- Flux principal : `/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif`
- Sous-flux : `/cam/realmonitor?channel=1&subtype=1&unicast=true&proto=Onvif`

## Accès accordés à l'application

- `homeassistant_api` : lecture des états et appel des services (PTZ, réglages Imou, ai_task, notifications, TV, raccourcis).
- `map: media` : pièces jointes de l'analyse IA (`/media/sentinel/ia`, supprimées après l'analyse) et images des notifications (gardées 7 jours).
- `map: homeassistant_config` : installation de la carte dans `/config/www/sentinel/`.

## Stockage et rétention

- Base SQLite `/data/sentinel.db` : caméras, secrets, incidents, réglages et journal.
- Enregistrement continu : `/data/recordings`, segments MP4 fragmentés de 5 min, conservés 1 à 90 jours.
- Événements (images et clips) : `/data/events`, conservés 1 à 365 jours.
- Segments HLS temporaires : `/data/live`.

## Sécurité

- Les mots de passe ne sont jamais renvoyés au navigateur. Les URL RTSP ne sortent pas du serveur.
- Les médias sont servis uniquement à travers l'Ingress Home Assistant.
- Les commandes Home Assistant se limitent aux entités associées à chaque caméra et aux raccourcis déclarés.
- Toute action définitive demande une confirmation : suppression, redémarrage, sirène, alarme.

## Limites connues

- L'audio n'est ni relayé ni enregistré (flux vidéo seul).
- L'audio bidirectionnel et les zones de détection Imou ne sont pas accessibles en local.
- La lecture H.265 dépend du navigateur : Safari et Chrome récents la gèrent, sinon le flux SD prend le relais.
- La relecture synchronisée de plusieurs caméras est prévue pour une version ultérieure.
