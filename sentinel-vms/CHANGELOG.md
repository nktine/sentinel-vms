# Journal des modifications

## 0.4.2
- Relecture réparée : les archives passent par un point d'accès qui gère les plages d'octets et le segment en cours d'écriture ; les segments vides sont ignorés puis supprimés.
- Fuseau horaire de l'hôte appliqué (noms des archives, jours, frise de relecture).
- Clips de détection en HD par défaut (session HD locale réutilisée, repli automatique sur le flux léger), réglable dans Détection et IA.
- Sirène manuelle de la caméra (double appui) dans le panneau de la caméra agrandie ; association automatique de l'entité siren.
- Direct et carte : hls.js utilisé en priorité (Chrome annonçait une lecture HLS native qui échouait).
- Carte Lovelace : bandeau des détections à largeur fixe, éléments masqués correctement.

## 0.4.1
- Connexion à Home Assistant corrigée : le jeton du Supervisor est relu dans l'environnement s6 (pilotage, détections, IA et vie privée étaient inactifs).
- Réglages guidés en 3 étapes par caméra (connexion, pilotage, options), réglages avancés repliés, test de connexion affiché sur place.
- Caméras Imou de Home Assistant proposées dans une liste : toutes les entités (orientation, positions, confidentialité, mouvement, vision nocturne, carte SD, heure, redémarrage, réglages) sont associées automatiquement, y compris depuis l'intégration locale.
- Bouton « Tout configurer » : occupants, moteurs IA, téléphones, mode invités, TV et caméras remplis depuis Home Assistant.
- Listes de choix (cases et menus) au lieu des identifiants à saisir ; modes d'analyse et de notification en cartes explicites.
- Le direct n'attend plus indéfiniment : message clair (port 37777 au lieu de 554, mode confidentialité, caméra injoignable) et bouton Réglages ; le port 37777 est refusé avec une explication.
- Bandeau « Terminez la configuration » dans la vue Direct tant qu'il reste une étape.

## 0.4.0
- Direct premium : mosaïque Auto / HD / SD, HLS fMP4 sans transcodage (H.265 étiqueté hvc1, repli SD), une session HD par caméra, arrêt des flux inactifs, préchauffage SD.
- Pilotage Imou via Home Assistant : PTZ, mode « Viser », positions enregistrées, interrupteurs Imou, vision nocturne, vie privée ; détection automatique des entités par préfixe.
- Zoom numérique (molette, pincement, double-tap, déplacement), pastille et contour de mouvement, capture, clip manuel 30 s, relecture à l'instant, plein écran, raccourcis clavier.
- Détections : incidents regroupés, 3 images et un clip pris sur le flux SD local, analyse IA structurée via ai_task (moteurs de secours, contexte présence / nuit / alarme / décor), notifications avec image.
- Événements : filtres, visionneuse image / clip, réanalyse, téléchargement, suppression unitaire et suppression des clips du jour (double appui).
- Relecture sur frise 24 h avec marqueurs d'événements et navigation clavier.
- Maintenance : état, carte SD avec alerte, codec HD / SD, synchronisation de l'heure, redémarrage, stockage du serveur, journal technique.
- Affichage de l'enregistreur sur la TV (entrée HDMI vérifiée), raccourcis Home Assistant, vie privée automatique facultative avec veille de nuit, mode invités.
- Carte Lovelace premium `custom:sentinel-vms-card`, installée dans /config/www/sentinel.
- Code séparé en modules (store, ha, engine, main) ; migration automatique des données 0.3.x.

## 0.3.2
- Affichage des captures JPEG dans le journal des événements.
- Association des médias aux événements dans SQLite.
- Suppression des événements et de leurs médias avec confirmation explicite.
- Version API alignée sur la version de l'application.


## 0.3.1
- Ajout d'une sonde de disponibilité RTSP et de lecture du codec/résolution.
- Ajout de la capture instantanée JPEG depuis le direct.
- Ajout de la suppression sécurisée d'une archive vidéo individuelle.
- Ajout du manifeste PWA et d'un cache hors ligne limité à la coque de l'interface (les API et médias ne sont jamais mis en cache).
- Conservation de l'architecture autonome FastAPI + FFmpeg + SQLite.

## Limites de cette version
- La détection d'événements, l'analyse IA, le PTZ ONVIF/IMOU, les préréglages, la vie privée automatique et le pilotage TV ne sont pas encore implémentés.
- La compatibilité du direct H.265 et les performances doivent être validées sur les caméras et navigateurs réels.
