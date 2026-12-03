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
- Le seed n’a pas été exécuté sur Atlas afin de préserver les données existantes; son implémentation ne crée désormais que les produits absents et préserve les produits/stock déjà présents.
