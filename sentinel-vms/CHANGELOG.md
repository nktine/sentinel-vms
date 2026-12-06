# Journal des modifications

## 1.4.5 — Relecture qui démarre vraiment
- **Archives SENTINEL : écran noir** : les segments étaient en MP4 fragmenté sans index ; pour s'y placer, le navigateur devait les parcourir morceau par morceau à travers Home Assistant, et rien ne s'affichait. Chaque segment terminé est maintenant réécrit (sans réencodage, en tâche de fond) en MP4 classique indexé : la lecture démarre tout de suite. Les archives existantes sont converties petit à petit (6 toutes les 30 s).
- **Carte SD Reolink : écran noir** : Home Assistant fournit déjà l'enregistrement en flux HLS ; le navigateur le lit maintenant directement, au lieu de passer par FFmpeg sur le Pi (qui échouait avec « Connection refused »). En cas d'échec, le message donne toutes les erreurs rencontrées.

## 1.4.4 — Relecture et stockage fiables
- **Relecture vide** : quand le lien avec SENTINEL était perdu (application redémarrée, session Home Assistant expirée), la frise restait vide sans explication alors que les archives existaient. L'interface le détecte maintenant, l'annonce et se reconnecte toute seule.
- La Relecture attend la liste des caméras avant de charger la frise.
- **Maintenance → Stockage** affiche le disque où SENTINEL enregistre réellement (disque USB, dossier, carte SD du Pi) et son nom, au lieu du disque de Home Assistant.

## 1.4.3 — Interface toujours à jour
- Après une mise à jour, le navigateur pouvait garder l'ancienne interface en cache (adresse des fichiers figée sur 1.4.0) : la version affichée et les adresses suivent maintenant la version installée.

## 1.4.2 — Disque USB abîmé : formatage
- Un disque USB que SENTINEL ne peut pas monter (NTFS abîmé ou mal démonté, système de fichiers inconnu) est signalé dans Réglages → Stockage avec un bouton **Préparer pour SENTINEL (efface tout)** : le disque est effacé et formaté en ext4 (étiquette SENTINEL), après confirmation (taper EFFACER). Jamais le disque de Home Assistant.
- Un montage qui ne répond pas n'est plus réessayé à chaque requête (nouvel essai 10 min plus tard) et ne bloque plus la page Stockage.

## 1.4.1 — Disque USB monté par SENTINEL
- **Disque dur USB** : Home Assistant OS ne monte pas les disques USB, SENTINEL ne les voyait donc pas. SENTINEL les monte désormais lui-même (ext4, exFAT, FAT, NTFS via le pilote noyau, y compris un NTFS mal démonté par Windows), jamais le disque de Home Assistant ni une partition système. L'application demande l'accès à `/dev/sda`, `/dev/sdb` et leurs partitions. Après avoir branché un disque, redémarrez l'application.
- Disque retiré : démontage propre et retour au support suivant (carte SD du Pi ou secours).

## 1.4.0 — Recherche IA
- **Recherche en langage courant** dans les Événements : « personne avec un pull bleu hier soir sur le jardin ». L'IA traduit la phrase en filtres (tenue et couleurs avec synonymes, caméra, période, catégorie), puis SENTINEL compare localement avec les détections : rien de lourd sur la machine. Résultats classés « Correspond », « Possible » ou « Partiel ».
- **Signalement** ajouté à l'analyse IA de chaque détection : vêtements et couleurs de chaque personne, véhicules (type, couleur, logo), fiabilité des couleurs (vision de nuit).
- **Anciennes détections** : analyse après coup de leur signalement depuis la recherche (un appel IA par détection, arrêtable), sans changer leur niveau ni leur résumé.
- Sans IA joignable, recherche par mots-clés (« hier », « ce soir », nom de caméra reconnus).

## 1.3.0 — Home Assistant 2026.12
- **Carte du tableau de bord pour tous les comptes** : connexion par les nouvelles commandes `supervisor/ingress/*` (Home Assistant 2026.12), utilisables sans compte administrateur ; l'ancienne méthode reste en secours.
- **Vignettes des enregistrements Reolink** au survol de la frise (source « Carte SD »), fournies par Home Assistant 2026.12.
- **Usure du SSD** de Home Assistant dans Maintenance ; au-delà de 80 %, alerte et plus aucun enregistrement SENTINEL sur ce disque.
- **Direct** : l'écran reste allumé pendant le direct et la relecture ; mini-carte de la zone visible quand on zoome.

## 1.2.1 — Carte SD du Pi en erreur
- Une carte SD du Pi qui renvoie des erreurs de lecture / écriture (carte abîmée ou contrefaite) est démontée et laissée de côté 1 h, avec un message dans le journal, au lieu de bloquer SENTINEL ; l'enregistrement passe au secours.
- Plus de double montage de la carte ; le panneau Serveur et la rétention résistent à un support en erreur.

## 1.2.0 — Disque USB en priorité, rotation automatique
- **Priorité au disque dur USB** branché sur Home Assistant, détecté automatiquement ; **sinon la carte SD du Raspberry Pi**, que SENTINEL monte lui-même (Home Assistant ne le fait pas ; la carte de démarrage n'est jamais utilisée) ; sinon pause (rien sur le disque de Home Assistant) ou disque de Home Assistant au choix. Bascule automatique au branchement / retrait, notée dans le journal. L'application demande désormais l'accès à `/dev/mmcblk0p1` et le privilège de montage.
- **Rotation** : sous le seuil d'espace libre (10 % par défaut, réglable), les plus anciennes vidéos sont effacées pour laisser la place aux nouvelles. Les 6 dernières heures, les détections et le coffre-fort sont protégés. Disque de Home Assistant : 20 % toujours libres, enregistrement suspendu si besoin.
- « Garder les enregistrements » accepte **0 jour** : remplir le disque puis tourner en boucle.
- **Cartes SD Reolink** : vérification toutes les 6 h de l'écrasement automatique, activé par SENTINEL s'il est coupé (Réglages → Stockage → Vérifier maintenant).

## 1.1.0 — Relecture des cartes SD Reolink
- **Relecture de la carte SD des caméras Reolink** (Relecture → « Carte SD ») : les caméras Reolink ne proposent pas la relecture RTSP de leur carte, SENTINEL passe donc par l'intégration Reolink de Home Assistant. Aucun enregistrement continu n'est nécessaire sur le disque de Home Assistant.
- La frise affiche les enregistrements réellement présents sur la carte ; la lecture enchaîne automatiquement sur l'enregistrement suivant.
- Si l'instant choisi tombe entre deux enregistrements (carte réglée sur « détection »), la lecture reprend au suivant.

## 1.0.0 — Version complète
- **Recherche des caméras sur le réseau** (Réglages → Caméras → Rechercher) : caméras ONVIF (marque, modèle) et RTSP ; ajout en quelques clics, adresses des flux lues par ONVIF ou d'après la marque (Reolink, Imou, Dahua, Hikvision, Tapo, Axis, Uniview, Amcrest, Foscam, EZVIZ), image vérifiée.
- **Détection de mouvement intégrée**, sans capteur : zones surveillées, masques de confidentialité, lignes de passage (un sens ou les deux), sensibilité et surface minimale, éditeur sur l'image avec jauge d'activité. État publié dans Home Assistant (`binary_sensor.sentinel_<caméra>_mouvement`).
- **Enregistrement sur mouvement** par caméra (en plus du continu), secondes gardées avant et après chaque détection.
- **Stockage** : dossier des enregistrements dans `/media` (disque ou NAS ajouté dans Home Assistant), **copie distante S3 ou SFTP** (détections et coffre-fort, ou tout) avec test et copie immédiate.
- **Export MP4** d'un passage depuis la Relecture (⬇), sans perte de qualité.
- **Relecture synchronisée** (⧉ ou touche M) : les autres caméras suivent en vignettes à la même seconde.
- **Mur d'écrans** (« Mur » ou touche W) : toutes les caméras en plein écran avec l'heure.
- **Thème clair**, sombre ou automatique.
- Licence **Apache 2.0** ; bouton « Buy me a coffee » sur la page du projet.
- Les enregistrements, flux et exports sont exclus des sauvegardes Home Assistant.

## 0.9.3 — Prêt à partager
- Plus aucune caméra imposée à l'installation : une installation neuve démarre vide, avec un bouton « Ajouter une caméra ».
- Plus de réglages par défaut propres à une installation (moteurs IA, entrée de la TV) : tout est choisi dans les Réglages ou par « Tout configurer ».
- Textes et exemples rendus génériques.
- Enregistrement continu : si une caméra ne répond plus, les nouvelles tentatives s'espacent (jusqu'à 10 min) au lieu de reprendre toutes les 15 s ; un seul message dans le journal, puis « rétabli » au retour de la caméra.

## 0.9.2
- **Mode vigilance** : à la maison mais en alerte. Les caméras restent actives même quand vous êtes là, chaque détection est analysée par l'IA et notifiée. Bouton « Vigilance » dans Direct (avec bandeau tant qu'il est actif) et réglage dans Réglages → Automatisations.
- **Vie privée** : un changement fait à la main (interrupteur « Confidentialité », appli de la caméra) est respecté jusqu'au prochain changement de situation, au lieu d'être annulé dans les 15 secondes.

## 0.9.1
- Direct : en caméra seule (filtre sur une caméra ou « Seule »), l'image disparaissait sur PC et tablette. Corrigé : la caméra s'affiche en grand, au format 16:9, à la hauteur de l'écran.
- Automatisations : sans automatisation Home Assistant équivalente, SENTINEL indique qu'il s'en charge seul (rien à créer) ; bouton « Créer l'interrupteur » qui ajoute l'entrée « Mode nuit caméra » dans Home Assistant et l'associe.
- Positions : texte d'aide corrigé quand aucune position n'est enregistrée.

## 0.9.0 — Automatisations
- Nouvel onglet **Réglages → Automatisations** : SENTINEL assure lui-même, avec vos réglages, la détection avec analyse IA et notification, la fin du mode nuit au lever du soleil et la vie privée des caméras.
- Les automatisations Home Assistant équivalentes sont détectées (caméras : vie privée, mode nuit, analyse, clips) et peuvent être mises en pause ou réactivées depuis SENTINEL ; un avertissement signale les doublons.
- Vie privée : masquage dès qu'une personne est là (ou seulement quand tout le monde est là), invités comptés comme présents, interrupteur « mode nuit caméra » qui force la surveillance, capteurs de présence (binary_sensor) acceptés comme occupants.
- Fin du mode nuit : au lever du soleil, l'interrupteur « mode nuit caméra » repasse à off.
- Direct sur tablette et petit écran de PC : les vidéos ne s'affichaient plus au-dessus des commandes (zone vidéo de largeur nulle). Corrigé, et une caméra seule tient désormais à l'écran.
- Enregistreur Imou (NVR) retiré : source de relecture, réglages, voie par caméra et bouton TV associé. La relecture propose les archives SENTINEL et la carte SD.
- Page d'accueil GitHub refaite (aperçus, prérequis Home Assistant, installation, prise en main) et documentation dans Home Assistant (onglet Documentation).

## 0.8.0 — Coffre-fort, téléphone et tablette
- Coffre-fort : passages de l'enregistrement continu (bouton 🔒 de la Relecture, 30 s à 1 h) et détections (« Mettre au coffre-fort ») copiés à part, jamais purgés par la durée de conservation ; titre et note modifiables, téléchargement, suppression confirmée ; code facultatif à 4–8 chiffres (Réglages → Stockage), verrouillage automatique après 15 min d'inactivité.
- Relecture : frise d'activité sous les archives (mouvement, personne, autres détections) tirée de l'historique Home Assistant, barres hautes et lisibles.
- Direct : détections IA en cours sur la vignette (personne, animal, véhicule, pleurs…) ; dernières détections en vignettes compactes.
- Téléphone : vidéo, puis commandes de la caméra (joystick, contrôles, actions en grille), puis détections ; relecture avec vidéo fixe en haut, barre de lecture en grille tactile, frise agrandie ; fenêtres en panneau bas ; barre de navigation à 6 entrées.
- Tablette et petits écrans de PC : commandes de la caméra sous la vidéo en colonnes, relecture qui tient à l'écran, barre de lecture sur une ligne.
- Carte Lovelace : éditeur visuel (Ajouter une carte → SENTINEL VMS), aperçu dans la liste, mode carte compacte proposé par défaut.

## 0.7.1
- Test de connexion par le relais go2rtc quand il est configuré : plus de délai dépassé avec les caméras Reolink, qui acceptent peu de connexions directes.

## 0.7.0 — Caméras Reolink
- Caméras Reolink reconnues dans Home Assistant (intégration Reolink) : orientation, arrêt PTZ, point de garde, confidentialité, détection personne, sirène, mode jour / nuit, infrarouge, suivi automatique, enregistrement carte SD, redémarrage et heure associés automatiquement.
- Orientation Reolink : la flèche lance le mouvement et SENTINEL envoie « arrêt PTZ » (au relâchement en maintien, après un court déplacement sinon).
- « Point de garde » proposé dans les positions.
- Chemins RTSP Reolink (H.264, flux principal et secondaire) remplis automatiquement à l'association.
- Caméra utilisable sans mot de passe dans SENTINEL quand elle passe par un flux go2rtc (le mot de passe reste dans go2rtc.yaml).
- Relecture : message clair pour la carte SD Reolink (pas de relecture RTSP), les archives SENTINEL restent disponibles.
- Interrupteurs Reolink sans intérêt masqués (e-mail, FTP, notifications de l'appli).

## 0.6.0 — Relecture professionnelle
- Recherche par date et heure à la seconde (bouton Aller, Entrée), jour précédent / suivant.
- Barre de lecture : lecture / pause, ±10 s, ±30 s, image par image, lecture arrière, vitesses ½× à 16×, événement précédent / suivant, capture de l'image affichée, téléchargement de l'archive, plein écran.
- Frise zoomable (24 h, 6 h, 1 h, 15 min), molette pour zoomer, glisser pour se déplacer, heure au survol, suivi automatique pendant la lecture.
- Liste des événements du jour à côté de la vidéo (clic : lecture 5 s avant ; double-clic : visionneuse).
- Changement de caméra ou de source en gardant le même instant.
- Raccourcis : Espace / K pause, J arrière, L avant (accélère), , . image par image, ← → ±10 s, Maj + ← → événements, F plein écran.

## 0.5.4
- Navigateurs sans H.265 (PC Windows / Linux) : la relecture de l'enregistreur prend d'abord le flux secondaire, sinon convertit en H.264 720p ; le direct HD en H.265 bascule sur le flux léger, et un flux léger en H.265 est converti par go2rtc.

## 0.5.3
- Relecture de l'enregistreur Imou en H.265 (caméra 4K) : codec détecté avant la lecture et étiqueté pour le navigateur.
- La relecture passe automatiquement sur l'enregistreur quand SENTINEL n'a pas d'archive ce jour-là.

## 0.5.2
- Diagnostic de la relecture (`/api/replay/diagnose`) : teste le direct et les variantes de relecture de la caméra ou de l'enregistreur et renvoie les échanges RTSP, sans mot de passe.

## 0.5.1
- Relecture carte SD / enregistreur : plusieurs formats d'URL Dahua essayés, délai réseau borné, et message précis (identifiants refusés, port injoignable, aucun enregistrement sur cette voie, relecture non proposée) au lieu d'une erreur générique ; erreur détaillée dans le journal technique (sans mot de passe).

## 0.5.0 — NVR professionnel
- Direct quasi instantané : quand SENTINEL est ouvert dans Home Assistant, la vidéo passe par go2rtc (WebRTC, MSE pour le H.265). Repli HLS automatique.
- Dock de contrôle toujours visible pour la caméra sélectionnée : joystick PTZ (maintien = déplacement continu), mode Viser, zoom, positions, contrôles rapides (confidentialité, lumière, détection personne / mouvement, suivi auto, sirène), vision nocturne, actions et réglages supplémentaires.
- Commandes envoyées directement par Home Assistant (réaction immédiate), états rafraîchis chaque seconde.
- Mosaïque / caméra seule (double-clic), sélection de caméra, raccourcis clavier conservés.
- Relecture depuis la carte SD de la caméra ou l'enregistreur Imou (lecture RTSP Dahua à partir de l'instant choisi), en plus des archives SENTINEL.
- Enregistrement, clips et analyses via le relais go2rtc quand il répond : une seule connexion à chaque caméra.
- Réglages : flux go2rtc par caméra (détectés depuis go2rtc.yaml), voie NVR, identifiants de l'enregistreur, relais go2rtc ; « Tout configurer » remplit aussi les flux.
- Carte Lovelace en mode application par défaut : la vue du tableau de bord affiche SENTINEL complet avec son menu.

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
