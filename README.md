# SENTINEL VMS

Application de vidéosurveillance autonome pour Home Assistant OS, conçue pour Raspberry Pi 5 (ARM64).

> État : socle initial de développement. Cette version fournit une interface web intégrée par Ingress et une API de configuration locale. Les flux vidéo, l'enregistrement, les archives et les commandes PTZ ne sont pas encore implémentés.

## Objectifs
- Application Home Assistant indépendante, démarrable/arrêtable depuis Paramètres → Applications.
- Interface responsive premium pour Mac, iPhone et tablette.
- Configuration manuelle des caméras (aucune adresse IP prédéfinie).
- API locale et stockage persistant sous `/data`.
- Accès distant via le domaine HTTPS Home Assistant existant, sous réserve que le proxy autorise Ingress et les ressources nécessaires.
- Aucun port RTSP des caméras exposé sur Internet.

## Installation (dépôt d'applications Home Assistant)
1. Ajouter l'URL de ce dépôt dans Paramètres → Applications → Magasins → Ajouter.
2. Actualiser les magasins puis rechercher SENTINEL VMS.
3. Installer l'application.
4. Démarrer SENTINEL VMS et ouvrir son interface depuis la page de l'application.
5. Renseigner les adresses IP et identifiants des caméras dans Paramètres.

Le dépôt doit être publié et les architectures de l'image construites avant une installation via le magasin. Voir « Développement local » ci-dessous.

## Développement
Le dépôt est un dépôt d'application Home Assistant. Pour une première validation, construire l'image pour l'architecture cible et tester l'Ingress dans une instance Home Assistant OS de test.

## Sécurité
- Ne pas committer d'adresses IP, mots de passe, URL RTSP ou jetons réels.
- Les secrets doivent rester dans le stockage local de l'application.
- Ne pas publier les flux RTSP directement sur Internet.
- L'accès distant doit passer par HTTPS Home Assistant et Ingress, puis être vérifié avec le reverse proxy réel.

## Feuille de route
1. Socle Ingress + configuration caméra.
2. Connexion RTSP et distribution vidéo légère (go2rtc), tests de compatibilité IMOU.
3. PTZ via ONVIF lorsque disponible.
4. Enregistrement et archives avec politique de rétention configurable.
5. Carte Lovelace SENTINEL et notifications Home Assistant.
