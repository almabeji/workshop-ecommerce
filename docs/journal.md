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
