# Journal des modifications

## 0.2.1
- Protection de la base SQLite : les routes média ne servent plus le répertoire /data complet.
- Migration unique des anciens paramètres JSON.
- Test de connexion RTSP avec ffprobe et retour codec/résolution.
- Fermeture explicite des connexions SQLite.

## 0.2.0
- Ajout du moteur FFmpeg.
- Flux en direct HLS à la demande.
- Enregistrement automatique en segments MP4 de cinq minutes.
- Consultation des archives et rétention configurable de 1 à 90 jours.
- Journal des événements techniques et état des services.
- Interface de configuration RTSP étendue avec port, chemin, activation et enregistrement automatique.
- Interface responsive et navigation opérationnelle.

## 0.1.1
- Correction du montage persistant : suppression du mapping addon_config vers /data, déjà réservé aux données privées de l'application par le Supervisor.
- Incrément de version pour déclencher la mise à jour dans le magasin d'applications.

## 0.1.0
- Première structure Home Assistant App avec Ingress.
- Interface web responsive sombre.
- Navigation Vue générale, Mur vidéo, Caméras, Événements et Archives.
- API locale de statut et configuration de deux caméras.
- Stockage de configuration sous /data.
- Aucun flux vidéo ni enregistrement actif à ce stade.
