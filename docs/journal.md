# Journal

## Phase 1

- Le workspace était vide et n'était pas encore un dépôt Git.
- Docker et les outils Node.js ont été détectés.
- Le premier build frontend a détecté une configuration TypeScript invalide dans `tsconfig.node.json`; `noEmit` a été ajouté.

## Phase 0

- Le dépôt est initialisé avec une seule branche `master` et aucun fichier modifié.
- Node.js v26.13.1, npm 11.20.0, Git 2.49.0, Docker 29.9.3 et Docker Compose v5.7.0 sont disponibles.
- Stripe CLI 1.55.17 est installé.
- WSL1 est déclaré disponible, mais l’environnement actuel utilise Docker Desktop.
- Aucun fichier `.env` réel n’est présent; les modèles `.env.example` sont disponibles.
- Les dépendances de production ne présentent aucune vulnérabilité avec `npm audit --omit=dev`.

## Phase 1

- Architecture monorepo complétée avec les dossiers backend/frontend ciblés pour les phases suivantes.
- Scripts racine `build`, `dev`, `test`, `lint`, `typecheck` et `start` configurés.
- ESLint et TypeScript sont maintenant vérifiables depuis chaque workspace.
- Vérifications finales : lint, typecheck et build passants.
- Le frontend a répondu HTTP 200 sur le port 5173.
- Le backend a répondu `{"status":"ok"}` sur `/api/health` au port 5001 lors du smoke test.

## Phase 2

- Ajout des modèles Product, Cart, Order et User.
- Ajout de l’expiration TTL du panier et d’un index unique sur l’identifiant Stripe.
- Ajout d’un jeu de 18 produits répartis dans 8 catégories.
- Les 5 tests Mongoose ont réussi avec MongoDB Memory Server.
- Typecheck, lint et build backend ont réussi.
- MongoDB Atlas reste à configurer localement avec `MONGODB_URI`.
- Connexion MongoDB Atlas vérifiée ensuite avec un ping réussi; l’URI a été fournie au processus de test uniquement et n’a pas été écrite dans un fichier.
- `backend/.env` a ensuite été créé pour le lancement local; `git check-ignore backend/.env` a confirmé son exclusion.
- `npm run db:verify -w backend` a réussi sur Atlas : CREATE, READ, UPDATE, DELETE; le produit de vérification a été supprimé.

## Phase 3

- Mise en place de l’identité visuelle Nexora, du routing et des pages d’accueil, catalogue, panier et 404.
- Ajout de styles responsive et d’une illustration CSS sans ressources produits fictives.
- Le premier contrôle responsive a détecté un débordement horizontal de l’illustration et une largeur minimale imposée; ces deux causes ont été corrigées et revérifiées dans le navigateur.
- Tests de routing frontend ajoutés; lint, typecheck, tests et build validés.
- Le catalogue reste volontairement non connecté; le branchement des vrais produits est prévu à la Phase 4.

## Phase 4

- Ajout de l’API catalogue avec recherche échappée, filtre catégorie insensible à la casse, plage de prix, tri, pagination et détails produit.
- Connexion du frontend via Axios à l’API réelle, avec recherche, filtres, pagination, états de chargement/erreur/vide, images et détail produit.
- Le seed non destructif a ajouté 18 produits manquants dans Atlas et remplacé uniquement trois URL d’images de seed défaillantes; aucun stock ni autre donnée produit n’a été modifié.
- Vérification Atlas : health connected, 18 produits, 8 catégories, filtre Laptops + prix renvoyant NovaBook 14; recherche NovaBook renvoyant un résultat.
- Vérification navigateur : 12 cartes sur la première page et images décodées; la recherche et le filtre catégorie affichent NovaBook 14.
- Les tests d’intégration backend utilisent MongoDB Memory Server; tests frontend couvrent catalogue, catégories et pagination.
- Les essais de navigation ont atteint l’ancienne limite globale de 100 requêtes. Le seuil reste limité en production (300/15 min) et passe à 1000/15 min hors production; la recherche est temporisée à 300 ms pour réduire les appels pendant la saisie.
- Le contrôle visuel desktop/mobile a confirmé les images du catalogue (12 cartes page 1, 6 cartes page 2) et l’absence de débordement horizontal sur mobile.
- Le health check Atlas, le listing, les catégories et les filtres ont été revérifiés après le redémarrage backend; 20 requêtes de catalogue de contrôle ont toutes répondu HTTP 200.
- Le seed non destructif a été exécuté sur Atlas : 18 produits ajoutés, puis trois images de seed corrigées sans toucher aux stocks.

## Phase 5

- Ajout de l’API du panier invité : lecture, ajout, mise à jour des quantités, suppression d’un article et vidage du panier. Le serveur calcule les totaux et refuse les quantités dépassant le stock.
- Le frontend conserve un identifiant UUID invité dans `localStorage`, partage l’état du panier et permet de gérer les articles depuis l’interface.
- Les tests backend (3 suites, 18 tests) et frontend (12 tests) passent. Lint, typecheck et build de production passent dans les deux workspaces.
- `npm run db:verify-cart -w backend` a vérifié le parcours READ, ADD, UPDATE, REMOVE et CLEAR directement contre Atlas; le panier de vérification temporaire a été supprimé.
- `git check-ignore backend/.env` confirme que la configuration locale contenant l’URI reste exclue de Git.

## Phase 6

- Ajout de l’API d’inscription, de connexion et de profil courant protégé par JWT; les mots de passe sont hachés avec bcrypt et l’email est normalisé.
- Le frontend propose les formulaires de connexion et d’inscription, un espace compte, l’affichage du profil et la déconnexion. Les appels API authentifiés portent le jeton Bearer.
- Le placeholder de secret JWT dans la configuration locale a été remplacé par une valeur aléatoire; cette valeur reste dans `backend/.env`, ignoré par Git, et n’est pas journalisée.
- Les tests backend d’authentification passent (4 suites, 22 tests) et les tests frontend passent (2 suites, 15 tests); lint, typecheck et build réussissent dans les deux workspaces.
- `npm run db:verify-auth -w backend` a vérifié inscription, connexion, profil protégé et rejet d’un mauvais mot de passe contre Atlas; l’utilisateur temporaire est supprimé dans un bloc de nettoyage garanti.
- Parcours navigateur connecté à Atlas vérifié : inscription, consultation du profil, déconnexion puis reconnexion. Le compte temporaire a ensuite été supprimé.
- Le contrôle mobile a détecté un débordement horizontal du nouvel en-tête d’authentification; la navigation passe sur deux lignes sous 520px, puis l’écran d’inscription a été revérifié sans débordement à 300px.
- `backend/.env.example` et le README documentent la configuration du secret local; le backend refuse les placeholders de démonstration.

## Bootstrap administrateur

- Ajout de `backend/scripts/create-admin.ts` et de la commande `npm run create-admin -w backend`. Les trois valeurs proviennent exclusivement de l’environnement local.
- Le service valide un mot de passe admin d’au moins 12 caractères (72 octets maximum), utilise bcrypt, prend un verrou MongoDB temporaire et refuse tout second bootstrap.
- L’email déjà associé à un client n’est jamais promu; l’inscription publique refuse tout champ `role`.
- Ajout de `requireAdmin`, appliqué avec l’authentification JWT à `/api/admin/dashboard`, ainsi que les routes frontend `/admin/login` et `/admin`.
- Vérification Atlas avec un client temporaire : son jeton a reçu HTTP 403 sur le dashboard admin; le compte de contrôle a été supprimé.
- Le mot de passe transmis était trop faible et n’a été ni enregistré ni utilisé. Un mot de passe aléatoire robuste a été placé uniquement dans le fichier ignoré `backend/.env`; sa valeur n’a pas été affichée.
- Le premier administrateur a été créé dans Atlas avec succès. La commande `npm run db:verify-admin -w backend` a vérifié la connexion de ce compte et l’accès au dashboard protégé.
- Le dashboard permet de créer des produits, mettre à jour leur stock et consulter les commandes et clients; les réponses excluent les hashes de mots de passe et les identifiants Stripe.

## Phase 7 - Checkout Stripe

- Ajout de `POST /api/orders/payment-intent` et d’un service qui reprend les produits/prix/quantités du panier MongoDB, revalide le stock, calcule le montant entier en centimes et crée une commande `pending`.
- Les tentatives réutilisent une clé d’idempotence; si la persistance de la commande échoue après création Stripe, le PaymentIntent est annulé lorsque possible.
- Ajout de la page `/checkout` avec Stripe Elements/Payment Element, indication d’erreur si les clés Stripe ne sont pas configurées et indication explicite que la confirmation finale dépendra du webhook.
- Les tests backend couvrent la création d’ordre, le montant serveur, l’idempotence, le panier vide, le stock insuffisant, le minimum Stripe, les identifiants invalides, les erreurs Stripe et la réponse 503 sans clé/configuration placeholder.
- Validation finale : 39 tests backend et 19 tests frontend passent; `npm run lint`, `npm run typecheck` et `npm run build` passent sur les deux workspaces.
- Les clés Stripe de test fournies ont été enregistrées uniquement dans `backend/.env` et `frontend/.env`; les deux fichiers sont ignorés par Git. Aucune valeur de clé n’est inscrite dans le dépôt.
- Le serveur local a répondu HTTP 200 sur le frontend et sur `/api/health` avec MongoDB connecté. Le parcours navigateur a chargé Stripe Payment Element; une tentative de paiement de test et une commande `pending` ont été initialisées, sans confirmer ni débiter de paiement.
- La confirmation du paiement reste à effectuer avec une carte Stripe de test; la confirmation définitive du serveur est traitée par webhook en Phase 8.

## Phase 8 - Webhooks et stock

- Ajout de `POST /api/webhooks/stripe` avant le parseur JSON, avec conservation du corps brut, validation de signature et réponse explicite en cas de configuration absente ou invalide.
- Les événements `payment_intent.succeeded`, `payment_intent.payment_failed` et `payment_intent.canceled` sont traités. Le succès vérifie l’identifiant du PaymentIntent, le montant reçu et la devise attendue avant de marquer la commande payée.
- La mise à jour de la commande et la décrémentation conditionnelle du stock sont exécutées dans une transaction MongoDB; l’événement Stripe et `inventoryDeductedAt` assurent l’idempotence même lors de nouvelles livraisons.
- Tests d’intégration avec MongoDB replica set en mémoire : 9 scénarios couvrent signatures, configuration manquante, succès, doublons, nouvel événement de succès, échec puis nouvelle tentative, annulation, montant incorrect et stock insuffisant.
- Pour la vérification Stripe locale réelle, configurer `STRIPE_WEBHOOK_SECRET` depuis Stripe CLI (`stripe listen --forward-to http://localhost:5000/api/webhooks/stripe`) dans le fichier ignoré `backend/.env`, puis effectuer un paiement carte de test. Cette vérification externe n’a pas été exécutée.
- Configuration locale complétée : Stripe CLI a généré le secret de signature, sauvegardé uniquement dans `backend/.env` (ignoré par Git); correspondance vérifiée sans afficher sa valeur. Backend redémarré avec MongoDB connecté; la route webhook rejette une signature invalide avec HTTP 400. Un événement de test `payment_intent.succeeded` a été transféré par Stripe CLI et reçu en HTTP 200. Cet événement n’était associé à aucune commande Nexora; aucun paiement réel de test ni décrément de stock n’a été validé.
- Les changements de statut de commande, les actions sur comptes clients et la modification/suppression de produits restent hors périmètre à ce stade.

## Phase 9 - Fonctions client

- Ajout du suivi des commandes du client connecté, avec états issus du backend.
- Ajout d’une liste de souhaits privée par compte et d’une page `/wishlist`.
- Ajout des avis produits : lecture publique, création réservée aux acheteurs ayant une commande payée contenant le produit, et unicité d’un avis par client/produit.
- Ajout des coupons à montant fixe ou pourcentage. Le serveur recalcule les remises depuis les prix en base; la création et la consultation des coupons sont réservées aux administrateurs.
- Ajout des notifications de commande privées au client, avec accusé de lecture. Les webhooks concernés créent les notifications dans la même transaction que le traitement de l’événement.
- Tests couvrant les routes et règles métier de suivi, avis, favoris, coupons et notifications.
- Validation : 56 tests backend et 20 tests frontend passent; lint, typecheck et build de production réussissent sur les deux workspaces.
- Les tests de paiement et de webhook sont automatisés, mais aucune transaction Stripe associée à une commande Nexora n’a été effectuée; le déclenchement CLI précédent a uniquement validé le transfert et la réponse HTTP 200.

## Phase 10 - Tests et corrections

- Les tests sont exécutés avec Jest/Supertest côté backend et Vitest/React Testing Library côté frontend. La commande racine `npm run test:coverage` exécute les deux rapports; le provider V8 manquant a été ajouté comme dépendance de développement frontend.
- 61 tests backend et 28 tests frontend passent. Les nouveaux tests UI exercent le devis checkout, l’application et le refus d’un coupon, la création du PaymentIntent, la confirmation côté interface, et les erreurs/succès de retrait des favoris.
- Les scénarios existants vérifient l’authentification, les rôles admin, les formulaires, le panier, les commandes, les coupons et les webhooks Stripe, notamment les signatures, doublons, reprises et déductions de stock.
- Couverture Jest backend : instructions 78,32 %, branches 70,85 %, fonctions 95,00 %, lignes 78,77 %. Couverture Vitest frontend : instructions 70,83 %, branches 63,06 %, fonctions 69,36 %, lignes 73,20 %. La couverture n’atteint pas 100 % et aucun seuil minimum n’est configuré; les rapports indiquent notamment des zones UI/API encore à couvrir.
- Correction de l’accès : un compte client désactivé est aussi refusé par le middleware d’authentification facultative utilisé au checkout, et non uniquement à la connexion et sur les routes d’authentification obligatoire.
- Correction du panier post-paiement : le webhook vide atomiquement le panier correspondant seulement s’il correspond encore exactement aux articles et quantités achetés; les modifications ultérieures du client sont préservées. Le checkout interroge un endpoint de statut limité à l’identité de checkout et recharge le panier uniquement après confirmation serveur. La consultation du statut peut également réparer un panier resté rempli après une commande déjà payée.
- Tests additionnels : le webhook conserve le panier après échec, le vide après succès, et préserve toute modification faite pendant le paiement; l’endpoint de statut est limité à la bonne identité de checkout et peut vider un panier correspondant à une commande déjà payée.
- Validation : lint, typecheck, tests et builds de production réussissent sur les deux workspaces. Aucun paiement Stripe associé à une vraie commande Nexora ni décrément réel de stock n’a été effectué; la stabilité de ce parcours end-to-end reste non confirmée.

## Phase 11 - Docker et CI/CD

- Ajout de builds multi-stage pour le backend Node et le frontend Nginx, avec les dépendances de production uniquement dans l’image runtime backend.
- Ajout d’un Compose local pour frontend et API, connecté à MongoDB Atlas externe (aucun service MongoDB local). Le frontend sert le SPA sur le port local 5173 et relaie `/api` vers le backend sur 5000.
- Les secrets sont injectés depuis `.env.docker`, ignoré par Git; seul `.env.docker.example` avec des valeurs fictives est suivi. Stripe reste facultatif pour lancer les services.
- Ajout d’une GitHub Actions CI sur push et pull request : validation des sujets Conventional Commits, lint, typecheck, tests, builds de production et builds des deux images Docker sans publication.
- Docker Desktop et Docker Engine sont actifs; `docker-compose.yml` est validé sans afficher les valeurs interpolées. Les images backend et frontend se construisent, et Compose lance les deux services; les deux conteneurs sont healthy.
- Après résolution du problème Atlas, `/api/health` répond HTTP 200 avec `database: connected`, directement sur le backend et via le proxy frontend. La route SPA `/admin/login` et le healthcheck frontend répondent HTTP 200; la lecture de contrôle du catalogue produit répond HTTP 200. Vérifications sans modification des données Atlas.
- Le backend s’exécute sous l’utilisateur non-root `node`; aucune base locale n’est démarrée. Le workflow GitHub Actions est configuré, mais son exécution distante et les protections de branche restent à vérifier après push/configuration du dépôt.

## Phase 13 - Préparation du déploiement

- L’utilisateur a choisi Render pour l’API et Vercel pour le frontend; aucun domaine personnalisé pour le moment.
- Ajout de `render.yaml` pour le service Node, son healthcheck et la saisie des secrets dans Render; le plan gratuit est le défaut et peut se mettre en veille.
- Ajout de `vercel.json` pour le build Vite du workspace frontend et le fallback SPA; ajout de `.vercel/` au `.gitignore`.
- README documente les étapes Atlas, les variables à saisir dans les dashboards, CORS, Stripe live webhook, bootstrap admin production et les vérifications publiques. Aucun secret de production n’a été demandé ni enregistré.
- Aucun déploiement public n’a encore été lancé : il faut configurer les accès Atlas/Render/Vercel/Stripe dans leurs interfaces et publier les fichiers de configuration sur GitHub.
- Le premier build Blueprint Render a échoué car `NODE_ENV=production` faisait omettre les dépendances TypeScript de développement pendant `npm ci`. La commande Render installe maintenant les dépendances de build avec `npm ci --include=dev`, compile le backend, puis retire les dépendances de développement avec `npm prune --omit=dev`. Cette séquence a été vérifiée localement avec `NODE_ENV=production`; build backend réussi et prune runtime sans vulnérabilité détectée.

## Phase 12 - Gestion admin

- Ajout de l’édition des produits avec validation stricte; suppression autorisée uniquement si aucun historique de commande ne référence le produit.
- Ajout d’un statut de préparation distinct du statut de paiement. Seules les commandes payées peuvent progresser, étape par étape : en attente, préparation, expédition, livraison. La confirmation de paiement reste réservée au webhook Stripe.
- Ajout de la désactivation/réactivation des comptes clients par un administrateur. Les comptes désactivés ne peuvent plus se connecter ni appeler les routes authentifiées; les comptes administrateurs ne peuvent pas être modifiés via cette action.
- Le suivi client affiche désormais l’état de préparation; les commandes historiques sans ce champ sont présentées comme « en attente ».
- Tests couvrant les actions d’administration et le refus d’accès : 57 tests backend et 21 frontend réussissent. Lint, typecheck et build de production réussissent sur les deux workspaces.
