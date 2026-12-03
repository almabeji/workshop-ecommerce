import { BrowserRouter, Link, NavLink, Route, Routes } from "react-router-dom";
import "./styles/global.css";

function Layout() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Nexora, accueil">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>NEXORA</span>
        </Link>
        <nav className="main-nav" aria-label="Navigation principale">
          <NavLink to="/" end>
            Accueil
          </NavLink>
          <NavLink to="/products">Catalogue</NavLink>
        </nav>
        <Link className="cart-link" to="/cart">
          <span className="cart-icon" aria-hidden="true">
            ◇
          </span>
          <span>Panier</span>
        </Link>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <Link className="brand footer-brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>NEXORA</span>
        </Link>
        <p>La technologie, choisie avec intention.</p>
        <span className="footer-note">© {new Date().getFullYear()} Nexora</span>
      </footer>
    </div>
  );
}

function HomePage() {
  return (
    <div className="home-page">
      <section className="hero content-width">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" />
            VOTRE ESPACE HIGH-TECH
          </p>
          <h1>
            Le bon matériel.
            <br />
            <span>Vos meilleures idées.</span>
          </h1>
          <p className="hero-description">
            Explorez un univers de composants et d’équipements informatiques
            pensés pour accompagner vos projets, du setup quotidien aux grandes
            performances.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/products">
              Explorer le catalogue <span aria-hidden="true">↗</span>
            </Link>
            <a className="text-link" href="#approche">
              Découvrir Nexora <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-caption">
            <span className="caption-line" />
            <span>TECHNOLOGIE, SANS COMPROMIS</span>
          </div>
        </div>
        <div className="hero-art" aria-label="Illustration abstraite d’un ordinateur">
          <div className="art-glow" />
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-chip">
            <div className="chip-topline">
              <span>NXR / CORE</span>
              <span>01—24</span>
            </div>
            <div className="chip-symbol" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="chip-bottomline">
              <span>ENGINEERED FOR WHAT’S NEXT</span>
              <span className="chip-status">● ONLINE</span>
            </div>
          </div>
          <span className="art-index">FIG. 01 / PERFORMANCE</span>
          <span className="art-coordinate">48°51′24″N&nbsp; 2°21′08″E</span>
        </div>
      </section>
      <section className="approach content-width" id="approche">
        <div className="section-label">
          <span>01</span>
          <span>NOTRE APPROCHE</span>
        </div>
        <div className="approach-content">
          <h2>
            Chaque détail compte.
            <br />
            <span>À commencer par le choix.</span>
          </h2>
          <p>
            Construire, créer, jouer ou travailler : trouvez les équipements
            qui correspondent à votre façon d’avancer. Notre catalogue se
            concentre sur l’essentiel, avec une expérience simple et claire.
          </p>
        </div>
      </section>
      <section className="home-cta content-width">
        <div>
          <p className="eyebrow">PRÊT À TROUVER VOTRE SETUP ?</p>
          <h2>La suite commence ici.</h2>
        </div>
        <Link className="button button-dark" to="/products">
          Voir le catalogue <span aria-hidden="true">↗</span>
        </Link>
      </section>
    </div>
  );
}

function ProductsPage() {
  return (
    <section className="inner-page content-width">
      <p className="eyebrow">
        <span className="eyebrow-dot" />
        NEXORA / CATALOGUE
      </p>
      <h1>Le catalogue</h1>
      <p className="inner-description">
        Retrouvez ici les équipements et composants disponibles.
      </p>
      <div className="notice-panel">
        <span className="notice-number">01</span>
        <div>
          <h2>Le catalogue arrive bientôt.</h2>
          <p>Les produits seront affichés ici dès que le catalogue sera connecté.</p>
        </div>
      </div>
    </section>
  );
}

function CartPage() {
  return (
    <section className="inner-page content-width">
      <p className="eyebrow">
        <span className="eyebrow-dot" />
        NEXORA / VOTRE SÉLECTION
      </p>
      <h1>Votre panier</h1>
      <div className="empty-state">
        <div className="empty-icon" aria-hidden="true">
          ◇
        </div>
        <h2>Votre panier est encore vide.</h2>
        <p>Parcourez le catalogue pour découvrir les produits disponibles.</p>
        <Link className="button button-primary" to="/products">
          Explorer le catalogue <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </section>
  );
}

function NotFoundPage() {
  return (
    <section className="inner-page not-found content-width">
      <p className="eyebrow">ERREUR / 404</p>
      <h1>Cette page n’existe pas.</h1>
      <p className="inner-description">
        Le lien est peut-être incorrect ou la page a été déplacée.
      </p>
      <Link className="button button-primary" to="/">
        Retour à l’accueil <span aria-hidden="true">↗</span>
      </Link>
    </section>
  );
}

export function AppRoutes() {
  return <Layout />;
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
