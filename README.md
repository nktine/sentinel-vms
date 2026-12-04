<div align="center">

<img src="sentinel-vms/app/assets/icon.svg" width="88" alt="SENTINEL">

# SENTINEL VMS

**La vidéosurveillance professionnelle, intégrée à Home Assistant.**
Direct instantané, relecture synchronisée à la seconde, détection avec zones et lignes de passage, analyse IA, coffre-fort vidéo, copie S3 / SFTP, sur PC, tablette et téléphone.

[![Version](https://img.shields.io/badge/version-1.0.0-5ff0ff?style=flat-square&labelColor=0b1424)](sentinel-vms/CHANGELOG.md)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-application-3d7bff?style=flat-square&logo=homeassistant&logoColor=white&labelColor=0b1424)](https://www.home-assistant.io/)
[![Architectures](https://img.shields.io/badge/arch-aarch64%20%7C%20amd64-34d399?style=flat-square&labelColor=0b1424)](sentinel-vms/config.yaml)
[![Langue](https://img.shields.io/badge/interface-fran%C3%A7ais-a78bfa?style=flat-square&labelColor=0b1424)](#)
[![Licence Apache 2.0](https://img.shields.io/badge/licence-Apache%202.0-f59e0b?style=flat-square&labelColor=0b1424)](LICENSE)
[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-%E2%98%95-FFDD00?style=flat-square&logo=buymeacoffee&logoColor=black&labelColor=0b1424)](https://buymeacoffee.com/allsecu)

[![Ajouter le dépôt à Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fnktine%2Fsentinel-vms)

<img src="docs/hero.jpg" alt="SENTINEL sur PC et téléphone" width="100%">

</div>

---

## Sommaire

- [Pourquoi SENTINEL](#pourquoi-sentinel)
- [Aperçu](#aperçu)
- [Fonctionnalités](#fonctionnalités)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Premier démarrage](#premier-démarrage)
- [Carte pour le tableau de bord](#carte-pour-le-tableau-de-bord)
- [Prise en main](#prise-en-main)
- [Stockage, vie privée et sécurité](#stockage-vie-privée-et-sécurité)
- [Dépannage](#dépannage)
- [Soutenir le projet](#soutenir-le-projet)
- [Feuille de route](#feuille-de-route)

---

## Pourquoi SENTINEL

| | |
|---|---|
| **Tout dans Home Assistant** | Une application (add-on) avec son interface dans la barre latérale, sans serveur ni abonnement à côté. |
| **Léger** | Pensé pour un Raspberry Pi 5 : aucun réencodage, flux recopiés tels quels, une seule connexion par caméra grâce à go2rtc. |
| **Instantané** | Direct en WebRTC par go2rtc, repli automatique en HLS. |
| **Intelligent** | Chaque détection est décrite par l'IA de votre choix, avec le contexte de la maison (présence, nuit, alarme, invités). |
| **Pensé pour tous les écrans** | Mises en page dédiées : PC (même petit écran), tablette murale, téléphone. |
| **Respect de la vie privée** | Masquage automatique quand vous êtes là, mode invités, tout reste en local. |

## Aperçu

<table>
<tr>
<td width="50%"><img src="docs/direct.jpg" alt="Direct"><br><b>Direct</b> : mosaïque temps réel, détections IA en cours sur l'image, commandes de la caméra (orientation, positions, contrôles, actions).</td>
<td width="50%"><img src="docs/relecture.jpg" alt="Relecture"><br><b>Relecture</b> : recherche à la seconde, lecture de ½× à 16×, avant ou arrière, image par image, frise d'activité (mouvement, personne, autres détections).</td>
</tr>
<tr>
<td><img src="docs/evenements.jpg" alt="Événements"><br><b>Événements</b> : chaque détection avec son image, son clip HD et l'analyse de l'IA, filtrables par caméra, catégorie, niveau et jour.</td>
<td><img src="docs/detection.jpg" alt="Détection"><br><b>Visionneuse</b> : analyse détaillée, réanalyse, relecture à l'instant, téléchargement, mise au coffre-fort.</td>
</tr>
<tr>
<td><img src="docs/coffre-fort.jpg" alt="Coffre-fort"><br><b>Coffre-fort</b> : les vidéos importantes, protégées par un code et jamais effacées automatiquement.</td>
<td><img src="docs/tablette.jpg" alt="Tablette"><br><b>Tablette</b> : la vidéo en haut, les commandes en colonnes juste dessous.</td>
</tr>
</table>

<div align="center"><img src="docs/telephone.jpg" alt="SENTINEL sur téléphone" width="92%"><br><sub>Sur téléphone : direct et commandes au pouce, relecture avec vidéo fixe en haut, coffre-fort.</sub></div>

## Fonctionnalités

<details open>
<summary><b>Direct et pilotage</b></summary>

- Mosaïque ou caméra seule, qualité **Auto / HD / SD** (Auto : SD en mosaïque, HD quand une caméra est agrandie).
- Direct quasi instantané en **WebRTC / MSE** par go2rtc, repli **HLS** sans réencodage. Le H.265 est géré : si le navigateur ne le lit pas, SENTINEL affiche le flux léger ou le fait convertir.
- **Détections IA en cours** sur l'image (personne, animal, véhicule, pleurs, visage, colis…), pastille de mouvement et contour lumineux.
- **Orientation PTZ** au joystick (maintien = mouvement continu), mode **Viser** (on touche un point de l'image), positions enregistrées, point de garde.
- **Zoom numérique** jusqu'à 6× : molette, pincement, glisser.
- **Contrôles rapides** : confidentialité, lumière, détection, suivi automatique, sirène (double appui), vision nocturne.
- **Actions** : capture, clip de 30 s, relecture à l'instant, plein écran.
- **Raccourcis** Home Assistant de votre choix : mode invités, projecteur, alarme…
- **Mur d'écrans** (touche W) : toutes les caméras en plein écran, sans aucune commande, avec l'heure. Idéal sur une TV ou une tablette murale.
- **Thème sombre, clair ou automatique** (selon le système), d'un toucher en bas de la barre latérale.
</details>

<details>
<summary><b>Caméras : recherche sur le réseau et ajout en quelques clics</b></summary>

- **Rechercher** (Réglages → Caméras) parcourt votre réseau local : caméras **ONVIF** (marque et modèle affichés) et flux **RTSP**.
- Saisissez l'identifiant et le mot de passe de la caméra : SENTINEL lit lui-même, par ONVIF, l'adresse du flux principal et du sous-flux, puis vérifie l'image.
- Sans ONVIF, les adresses habituelles de la marque sont proposées : Reolink, Imou, Dahua, Hikvision, TP-Link Tapo, Axis, Uniview, Amcrest, Foscam, EZVIZ.
- Toujours possible à la main, pour toute caméra RTSP.
</details>

<details>
<summary><b>Détection de mouvement intégrée : zones, masques, lignes de passage</b></summary>

- Aucun capteur nécessaire : SENTINEL analyse lui-même 5 images par seconde en basse définition (très peu de processeur, rien à installer).
- **Zones** : seules les parties dessinées sont surveillées (allée, porte, jardin).
- **Masques de confidentialité** : parties toujours ignorées (arbre, route, fenêtre du voisin).
- **Lignes de passage** : un incident « Passage : Portail » quand quelque chose franchit la ligne, dans un sens ou dans les deux.
- Éditeur sur l'image de la caméra, avec jauge d'activité en direct pour régler la sensibilité et la surface minimale.
- Fonctionne en plus des détections de la caméra (Imou, Reolink) ; l'état est publié dans Home Assistant (`binary_sensor.sentinel_<caméra>_mouvement`) pour vos automatisations.
</details>

<details>
<summary><b>Détections et analyse IA</b></summary>

- Un mouvement ouvre un **incident** ; les mouvements rapprochés sont regroupés (délai réglable).
- Images et clip pris sur le flux déjà ouvert : environ 2 s d'images **avant** le mouvement, aucune connexion de plus à la caméra.
- Analyse par **n'importe quelle entité `ai_task`** de Home Assistant, plusieurs moteurs pouvant se relayer en cas de panne.
- Résultat structuré : catégorie, nombre de personnes, action, visage, objets, **niveau** (info, attention, alerte), résumé.
- **Recherche IA** dans les événements, en langage courant : « personne avec un pull bleu hier soir sur le jardin », « livreur avec un colis ». Rien de lourd sur la machine : l'IA note le signalement (vêtements, couleurs, véhicules) de chaque détection, puis la recherche se fait localement.
- **Notifications** avec image, selon une règle (absence, nuit, alerte), les alertes en priorité haute.
</details>

<details>
<summary><b>Relecture professionnelle</b></summary>

- Deux sources : **archives SENTINEL** et **carte SD** de la caméra.
- **Relecture synchronisée** (touche M) : les autres caméras suivent en vignettes, à la même seconde ; un toucher sur une vignette la passe en grand.
- Recherche par date et heure à la seconde, jour précédent ou suivant.
- Lecture et pause, ±10 s, ±30 s, **image par image**, **lecture arrière**, vitesses **½× à 16×**, événement précédent ou suivant.
- **Frise** zoomable (24 h → 15 min) : archives, marqueurs d'événements et **activité** (mouvement, personne, autres détections) issue de l'historique Home Assistant.
- Capture de l'image affichée, **export MP4** d'un passage choisi (sans perte de qualité), plein écran.
</details>

<details>
<summary><b>Enregistrement et stockage</b></summary>

- Par caméra : **continu** (24 h/24), **sur mouvement** (seulement autour des détections, avec secondes avant et après réglables) ou désactivé.
- Enregistrement sans réencodage (copie du flux), segments MP4.
- Où : disque de Home Assistant ou **NAS** (partage SMB / NFS ajouté dans Home Assistant, usage « Média »), conservation de 1 à 90 jours.
- **Copie distante** hors de la maison : **S3** (Amazon, Backblaze, Wasabi, MinIO…) ou **SFTP**, détections et coffre-fort seulement ou tout, avec sa propre durée de conservation.
</details>

<details>
<summary><b>Coffre-fort</b></summary>

- Depuis la relecture (bouton 🔒) : copie d'un passage de **30 s à 1 h**, avec des choix rapides (−30 s / +1 min 30, ± 5 min…).
- Depuis une détection : « Mettre au coffre-fort » copie son clip.
- Les éléments sont **jamais purgés** par la durée de conservation. On peut leur donner un titre et une note, les télécharger, et les supprimer avec confirmation.
- **Code facultatif** de 4 à 8 chiffres (stocké haché), verrouillage automatique après 15 min.
</details>

<details>
<summary><b>Automatisations</b></summary>

- **Détection, analyse IA et notification**, **fin du mode nuit au lever du soleil** et **vie privée** assurées par SENTINEL, avec vos réglages (Réglages → Automatisations).
- Vie privée sur mesure : masquage dès qu'une personne est là ou seulement quand tout le monde est là, invités comptés comme présents, veille de nuit (téléphones en charge, soleil couché, TV éteinte), interrupteur « mode nuit caméra ».
- Les automatisations Home Assistant qui font la même chose sont détectées ; SENTINEL signale les doublons et permet de les mettre en pause ou de les réactiver.
- **Mode vigilance** : à la maison mais en alerte, caméras actives et notification à chaque détection, d'un toucher depuis Direct.
- Un changement de vie privée fait à la main est respecté jusqu'au prochain changement de situation.
</details>

<details>
<summary><b>Maintenance, vie privée, invités</b></summary>

- Par caméra : état, remplissage de la carte SD (alerte), codecs, enregistrement continu, vérification du codec, synchronisation de l'heure, redémarrage.
- Serveur : version, stockage, FFmpeg, Home Assistant, flux actifs, journal technique.
- **Vie privée** : caméra masquée = ni image, ni enregistrement, ni analyse ; règle automatique facultative (tout le monde à la maison) avec veille de nuit.
- **Mode invités** : seuls le direct et l'orientation restent accessibles.
</details>

## Prérequis

| Élément | Nécessaire | Détail |
|---|:---:|---|
| **Home Assistant OS** ou **Supervised** | ✅ | Les applications (add-ons) demandent le Supervisor. Home Assistant Container et Core ne les acceptent pas. |
| Machine **aarch64** ou **amd64** | ✅ | Raspberry Pi 5 (4 Go ou plus), mini-PC, machine virtuelle. |
| Caméras avec flux **RTSP** (ONVIF conseillé) | ✅ | Toutes marques, accessibles sur le réseau local (adresse IP fixe conseillée). ONVIF permet l'ajout automatique. |
| Stockage sur **SSD** | Recommandé | Indispensable pour l'enregistrement continu : une carte SD de Raspberry s'use vite. |
| Intégration de la caméra dans Home Assistant | Recommandé | **Imou** ou **Reolink** : orientation, positions, confidentialité, détections, sirène, maintenance (associées automatiquement). |
| **go2rtc** + carte **WebRTC Camera** ([AlexxIT, HACS](https://github.com/AlexxIT/WebRTC)) | Recommandé | Direct instantané et une seule connexion par caméra. Sans eux, SENTINEL utilise le HLS (quelques secondes de retard). |
| Entité **`ai_task`** | Facultatif | Pour l'analyse IA : toute intégration qui fournit une tâche IA (Anthropic, Google, OpenAI, Ollama…). |
| Application mobile Home Assistant | Facultatif | Pour les notifications avec image (`notify.mobile_app_…`). |
| Compte **administrateur** | ✅ | L'interface et la carte passent par l'Ingress de Home Assistant. |

> **Ordre de grandeur du stockage** : un flux à 2 Mbit/s occupe environ **21 Go par jour** et par caméra. Avec 7 jours de conservation et 2 caméras, prévoyez environ 300 Go.

## Installation

1. Cliquez sur le bouton **Ajouter le dépôt** ci-dessus, ou ajoutez-le à la main :
   **Paramètres → Applications → Boutique → ⋮ → Dépôts** → `https://github.com/nktine/sentinel-vms`
2. Installez **SENTINEL VMS**, puis activez **Démarrage au boot**, **Chien de garde** et **Afficher dans la barre latérale**.
3. Démarrez l'application et ouvrez **SENTINEL** dans la barre latérale.

**Mise à jour** : *Paramètres → Applications → Boutique → ⋮ → Rechercher des mises à jour*, puis **Mettre à jour** sur SENTINEL.

## Premier démarrage

SENTINEL vous guide : un bandeau indique ce qu'il reste à configurer.

1. **Réglages → Caméras → ✦ Tout configurer**. SENTINEL :
   - associe chaque caméra à son appareil Home Assistant (Imou ou Reolink) et remplit toutes ses commandes ;
   - choisit les flux go2rtc correspondants ;
   - reprend les personnes, le mode invités, l'alarme, les téléphones et les moteurs IA déjà présents dans Home Assistant.
2. Pour chaque caméra, vérifiez l'**adresse IP** et le **mot de passe** (code de sécurité sous les caméras Imou), puis **Tester la connexion**.
3. Activez l'**enregistrement continu** des caméras à archiver, et décrivez ce que voit la caméra d'habitude : l'IA sera plus juste.
4. **Détection et IA** : quand analyser, quels moteurs, quand vous prévenir.
5. **Stockage** : durées de conservation et, si vous le souhaitez, le **code du coffre-fort**.

<details>
<summary>Chemins RTSP usuels</summary>

| Marque | Flux principal (HD) | Sous-flux (SD) |
|---|---|---|
| Imou / Dahua | `/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif` | `/cam/realmonitor?channel=1&subtype=1&unicast=true&proto=Onvif` |
| Reolink | `/h264Preview_01_main` | `/h264Preview_01_sub` |

Ils sont remplis automatiquement lors de l'association.
</details>

## Carte pour le tableau de bord

Au démarrage, SENTINEL installe sa carte dans `/config/www/sentinel/`.

1. **Paramètres → Tableaux de bord → ⋮ → Ressources → Ajouter une ressource**
   URL `/local/sentinel/sentinel-vms-card.js?v=1.0.0`, type **Module JavaScript**.
2. Sur un tableau de bord : **Modifier → Ajouter une carte → SENTINEL VMS**. Tout se règle visuellement :
   - **Carte** : direct, dernières détections, raccourcis ; un toucher ouvre la caméra en HD avec ses commandes ;
   - **Application complète** : SENTINEL entier dans le tableau de bord (idéal sur une tablette murale).

```yaml
type: custom:sentinel-vms-card
mode: compact          # compact (carte) ou app (application complète)
title: Caméras
quality: sd            # sd (léger) ou hd
cameras: [salon, terrasse]   # facultatif : sélection et ordre
show_events: true
show_shortcuts: true
```

## Prise en main

| Clavier (PC) | Action |
|---|---|
| `D` `E` `R` `C` `M` | Direct, Événements, Relecture, Coffre-fort, Maintenance |
| `←` `↑` `→` `↓` | Orientation de la caméra (Direct) |
| `+` `−` `0` · `V` · `F` | Zoom · Viser · Plein écran |
| `Espace` / `K` · `J` · `L` | Pause · lecture arrière · avance (accélère) |
| `,` `.` · `←` `→` · `Maj` + `←` `→` | Image par image · ±10 s · événement précédent / suivant |
| `Échap` | Fermer une fenêtre |

| Gestes (tablette, téléphone) | Action |
|---|---|
| Pincer, glisser | Zoomer et se déplacer dans l'image |
| Double-toucher | Caméra seule / mosaïque |
| Maintenir une flèche | Mouvement continu de la caméra |
| Toucher la frise | Lire à cet instant |

Toute action définitive (suppression, redémarrage, sirène, alarme) demande **un second appui**.

## Stockage, vie privée et sécurité

| Données | Emplacement | Conservation |
|---|---|---|
| Enregistrement (continu ou sur mouvement) | `/data/recordings`, ou un dossier de `/media` (disque, NAS) | 1 à 90 jours |
| Copie distante (facultative) | S3 ou SFTP de votre choix | 1 à 365 jours |
| Exports MP4 | `/data/exports` | 24 h |
| Détections (images, clips, analyses) | `/data/events` | 1 à 365 jours |
| **Coffre-fort** | `/data/vault` | **Illimitée** (suppression manuelle uniquement) |
| Réglages, secrets, journal | `/data/sentinel.db` (SQLite) | — |

- Les mots de passe et les adresses RTSP ne quittent jamais le serveur.
- Les vidéos ne sont servies qu'au travers de l'Ingress de Home Assistant, donc à un compte connecté.
- Le code du coffre-fort est stocké salé et haché (PBKDF2), et chaque tentative erronée est ralentie.
- Les images envoyées à l'IA sont supprimées après l'analyse.
- Les identifiants S3 / SFTP restent sur le serveur et sont transmis à curl par l'entrée standard, jamais en ligne de commande.
- Les enregistrements ne sont pas inclus dans les sauvegardes de Home Assistant (trop volumineux) ; le coffre-fort et les réglages le sont.
- Accès accordés : `homeassistant_api` (états et commandes), `hassio_api` (réseau local, pour la recherche des caméras), `media` (enregistrements, pièces jointes de l'IA et des notifications), `homeassistant_config` (installation de la carte).

## Dépannage

<details>
<summary><b>Le direct met quelques secondes à apparaître</b></summary>
Installez la carte WebRTC Camera et choisissez les flux go2rtc de chaque caméra (Réglages → Caméras, étape 2). Sinon SENTINEL passe par le HLS.
</details>

<details>
<summary><b>« Enregistrement continu : Arrêté »</b></summary>
La caméra est en vie privée (aucun enregistrement dans ce mode) ou l'enregistrement continu n'est pas activé dans ses options. Il reprend tout seul quand la vie privée se lève.
</details>

<details>
<summary><b>L'image HD ne s'affiche pas sur PC</b></summary>
Le flux HD est sans doute en H.265, que certains navigateurs ne lisent pas. SENTINEL affiche le flux léger ; réglez la caméra en H.264 si possible.
</details>

<details>
<summary><b>Pas d'analyse IA</b></summary>
Vérifiez qu'une entité <code>ai_task</code> existe dans Home Assistant et qu'elle est cochée dans Réglages → Détection et IA, puis touchez « Réanalyser » sur une détection.
</details>

## Soutenir le projet

SENTINEL est gratuit et libre. S'il vous rend service, un café fait toujours plaisir et aide à le faire avancer ☕

<a href="https://buymeacoffee.com/allsecu"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy me a coffee" height="48"></a>

Vous pouvez aussi aider en signalant un problème ou en proposant une idée dans les [issues](https://github.com/nktine/sentinel-vms/issues), ou en mettant une ⭐ au dépôt.

## Feuille de route

- Pilotage PTZ par ONVIF pour les caméras absentes de Home Assistant.
- Assistant de premier démarrage, ajout automatique de la carte au tableau de bord.
- Recherche dans les archives par type de détection et par zone.
- Interface multilingue.

## Structure du dépôt

```
repository.yaml            dépôt d'applications Home Assistant
sentinel-vms/
├── config.yaml            manifeste de l'application (version, accès, Ingress)
├── Dockerfile             image : Python, FastAPI, FFmpeg
├── CHANGELOG.md           journal des versions
├── DOCS.md                documentation affichée dans Home Assistant
└── app/
    ├── main.py            API web
    ├── engine.py          flux, enregistrement, détections, IA, coffre-fort
    ├── motion.py          détection intégrée (zones, masques, lignes)
    ├── onvif.py           recherche réseau et lecture ONVIF des flux
    ├── storage.py         enregistrement sur mouvement, copie S3 / SFTP
    ├── ha.py              pont vers Home Assistant
    ├── store.py           stockage SQLite
    ├── index.html, assets/   interface web
    └── lovelace/          carte du tableau de bord
docs/                      visuels de cette page
```

Les visuels de cette page utilisent des images de démonstration.

---

<details>
<summary><b>English summary</b></summary>

**SENTINEL VMS** is a lightweight, professional video management system packaged as a Home Assistant app (add-on), for aarch64 and amd64. It offers instant live view (WebRTC via go2rtc, HLS fallback), PTZ control, continuous recording with second-accurate replay (½× to 16×, reverse, frame-by-frame), AI-analysed detections through any Home Assistant `ai_task` entity, a PIN-protected video vault that retention never purges, privacy masking, guest mode, a dashboard card with a visual editor, and layouts dedicated to desktop, tablet and phone. The interface is in French. Requirements: Home Assistant OS or Supervised; recommended: SSD storage, Imou or Reolink integration, go2rtc with WebRTC Camera.
</details>
