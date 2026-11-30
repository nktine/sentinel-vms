# Journal des modifications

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
