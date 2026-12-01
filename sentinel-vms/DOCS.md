# SENTINEL VMS

Vidéosurveillance professionnelle dans Home Assistant : direct instantané, relecture à la seconde, détections analysées par IA, coffre-fort vidéo, sur PC, tablette et téléphone.

Présentation complète et captures : <https://github.com/nktine/sentinel-vms>

## Prérequis

- **Home Assistant OS ou Supervised**, machine aarch64 (Raspberry Pi 5 conseillé) ou amd64.
- Caméras accessibles en **RTSP** sur le réseau local.
- **SSD** recommandé pour l'enregistrement continu (environ 21 Go par jour et par caméra à 2 Mbit/s).
- Recommandé :
  - l'intégration de la caméra (**Imou** ou **Reolink**), pour l'orientation, la confidentialité, les détections, la sirène et la maintenance ;
  - **go2rtc** avec la carte **WebRTC Camera** (HACS), pour le direct instantané.
- Facultatif :
  - une entité **`ai_task`**, pour l'analyse IA ;
  - l'application mobile Home Assistant, pour les notifications avec image.

## Premier démarrage

1. Démarrez l'application, puis ouvrez **SENTINEL** dans la barre latérale.
2. **Réglages → Caméras → ✦ Tout configurer** : SENTINEL associe chaque caméra à son appareil Home Assistant et reprend ce qui existe déjà (personnes, mode invités, alarme, téléphones, moteurs IA, flux go2rtc).
3. Pour chaque caméra, vérifiez l'adresse IP et le mot de passe, puis touchez **Tester la connexion**.
4. Activez l'**enregistrement continu** des caméras à archiver.
5. Réglez **Détection et IA**, puis **Stockage** (durées de conservation, code du coffre-fort).

## Automatisations

**Réglages → Automatisations** : SENTINEL peut assurer la détection avec analyse IA et notification, la fin du mode nuit au lever du soleil et la vie privée des caméras. Si Home Assistant a déjà une automatisation équivalente, SENTINEL la signale et propose de la mettre en pause (réactivable au même endroit).

## Carte pour le tableau de bord

1. **Paramètres → Tableaux de bord → ⋮ → Ressources** : ajoutez `/local/sentinel/sentinel-vms-card.js?v=0.9.0` (Module JavaScript).
2. **Modifier le tableau de bord → Ajouter une carte → SENTINEL VMS** : choisissez **Carte** (direct, détections, raccourcis) ou **Application complète**.

## Coffre-fort

- Dans **Relecture**, le bouton 🔒 copie un passage de 30 s à 1 h.
- Dans une **détection**, « Mettre au coffre-fort » copie son clip.
- Ces vidéos ne sont jamais effacées par la durée de conservation.
- Un code facultatif de 4 à 8 chiffres les protège (Réglages → Stockage).

## Données

| Données | Emplacement | Conservation |
|---|---|---|
| Enregistrement continu | `/data/recordings` | 1 à 90 jours |
| Détections | `/data/events` | 1 à 365 jours |
| Coffre-fort | `/data/vault` | jusqu'à suppression manuelle |

Les sauvegardes de Home Assistant incluent ces données si l'application fait partie de la sauvegarde.

## Dépannage

- **Le direct met quelques secondes à apparaître** : choisissez les flux go2rtc de la caméra (Réglages → Caméras, étape 2).
- **« Enregistrement continu : Arrêté »** : la caméra est en vie privée ou l'option n'est pas activée.
- **Pas d'image HD sur PC** : le flux HD est sans doute en H.265 ; SENTINEL affiche alors le flux léger.
- **Pas d'analyse IA** : vérifiez qu'une entité `ai_task` est choisie dans Réglages → Détection et IA.
