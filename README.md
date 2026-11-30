# SENTINEL VMS

Application de vidéosurveillance légère et autonome pour Home Assistant OS, conçue pour Raspberry Pi 5 ARM64.

## Fonctions disponibles en version 0.2.1

- Application gérée indépendamment par Home Assistant Supervisor (démarrer, arrêter, redémarrer).
- Interface web responsive intégrée via Ingress.
- Configuration des caméras RTSP : adresse, port, identifiant, secret et chemin RTSP.
- Test de connexion RTSP avec détection du codec et de la résolution.
- Flux en direct à la demande via FFmpeg et HLS.
- Enregistrement automatique par segments MP4 de cinq minutes, sans transcodage vidéo.
- Archives consultables depuis l’interface.
- Rétention configurable de 1 à 90 jours avec purge automatique.
- Journal des opérations et état des processus.
- Stockage SQLite persistant sous /data ; secrets non renvoyés au navigateur.
- Migration des paramètres JSON de la version initiale.

## Installation / mise à jour

1. Dans Home Assistant, ouvre **Paramètres → Applications**.
2. Actualise le dépôt SENTINEL VMS.
3. Mets à jour l’application vers la version proposée.
4. Démarre SENTINEL et ouvre son interface depuis la page de l’application.
5. Dans **Caméras**, saisis l’adresse IP locale, le port RTSP, l’identifiant, le mot de passe et le chemin RTSP.
6. Clique sur **Enregistrer**, puis **Tester la connexion**.
7. Active la caméra. Pour enregistrer en continu, coche **Enregistrement automatique**.
8. Ouvre **Mur vidéo** pour lancer le direct.

Les caméras IMOU peuvent utiliser un chemin de type `/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif`. Le chemin exact, le compte et le profil vidéo dépendent du modèle et du firmware. Pour la lecture navigateur, privilégier H.264 ; aucun transcodage vidéo n’est effectué afin de limiter la charge CPU du Raspberry Pi.

## Stockage et rétention

Les paramètres et secrets sont conservés dans la base SQLite `/data/sentinel.db`. Les vidéos sont écrites dans `/data/recordings`, les segments HLS temporaires dans `/data/live`. Le Supervisor conserve le volume de données de l’application lors des mises à jour. La purge supprime les fichiers MP4 plus anciens que la durée choisie.

## Limites de cette version

- Les événements affichés sont les événements techniques SENTINEL (tests, démarrages, configuration), pas encore les détections de mouvement/personne émises par les caméras.
- Les commandes PTZ ONVIF, l’audio, les notifications Home Assistant et la carte Lovelace dédiée ne sont pas encore intégrés.
- Le direct HLS dépend du codec de la caméra et du navigateur. Le H.264 est recommandé. La compatibilité de l’Ingress avec la lecture distante doit être vérifiée sur l’installation réelle.
- L’enregistrement est en copie directe du flux vidéo, sans transcodage. Le flux audio n’est pas inclus dans les archives actuelles.
- La stabilité RTSP, les chemins IMOU et le comportement HLS doivent être validés sur les caméras réelles.

## Sécurité

- Ne jamais publier les identifiants ou les chemins RTSP avec secrets.
- Les mots de passe sont stockés uniquement côté application et ne sont pas renvoyés par l’API.
- Les flux RTSP ne sont pas exposés par un port Internet.
- Les médias sont servis uniquement à travers l’Ingress Home Assistant.
