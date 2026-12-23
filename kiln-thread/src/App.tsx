import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { Loading, Protected, supabase, useAuth } from './lib';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Admin from './pages/Admin';

// Change this to the address customers should write to.
const CONTACT_EMAIL = 'support@example.com';

type Item = { id: string; name: string; description: string; price: number; image_url: string | null };

// Categories are worked out from the product name, so no database change is needed.
const groups: Record<string, RegExp> = {
  Pottery: /\b(mug|planter|bowl|plate|jug|cup)\b/i,
  Textiles: /\b(cushion|throw|runner|bedsheet|mat|towel)\b/i,
  Wood: /\b(wood|wooden|spoon|spice|shelf|candle)\b/i,
};

function Nav() {
  const { session } = useAuth();
  const links = [['/', 'Home'], ['/categories', 'Categories'], ['/about', 'About'], ['/contact', 'Contact'],
    session ? ['/app', 'My account'] : ['/login', 'Log in']];
  return (
    <nav className="sticky top-0 z-10 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 p-4">
        <b className="mr-auto text-xl">Kiln &amp; Thread</b>
        {links.map(([to, label]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'underline decoration-amber-400 decoration-4' : '')}>{label}</NavLink>
        ))}
      </div>
    </nav>
  );
}

function Categories() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [choice, setChoice] = useState('All');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void supabase.from('products').select('*').eq('active', true).order('name').then(({ data, error }) => {
      setFailed(!!error);
      setItems((data ?? []) as Item[]);
    });
  }, []);
  if (!items) return <Loading />;
  const shown = items.filter((p) => choice === 'All' || groups[choice].test(p.name));
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4">
      <h1 className="text-3xl font-bold">Categories</h1>
      <div className="flex flex-wrap gap-2">
        {['All', ...Object.keys(groups)].map((c) => (
          <button key={c} className={c === choice ? 'btn' : 'card'} onClick={() => setChoice(c)}>{c}</button>
        ))}
      </div>
      {failed && <p role="alert">Could not load products. Refresh to try again.</p>}
      {!failed && shown.length === 0 && <p>No products in this category yet.</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        {shown.map((p) => (
          <article className="card space-y-2" key={p.id}>
            {p.image_url && <img src={p.image_url} alt={p.name} className="w-full object-cover" />}
            <h2 className="font-bold">{p.name}</h2><p>{p.description}</p><p>₹{p.price}</p>
            <Link className="btn" to="/app">Buy in shop</Link>
          </article>
        ))}
      </div>
    </main>
  );
}

const Info = ({ title, text }: { title: string; text: string }) => (
  <main className="mx-auto max-w-2xl space-y-3 p-4"><h1 className="text-3xl font-bold">{title}</h1><p>{text}</p></main>
);

export default function App() {
  return (
    <>
      <Nav />
      <Routes>
        {/* The wrapper hides the landing page's old mini navigation. */}
        <Route path="/" element={<div className="[&_main>nav]:hidden"><Landing /></div>} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/about" element={<Info title="About us" text="Kiln & Thread is an online store for pottery, textiles and wooden home goods. This site was built as an internship project." />} />
        <Route path="/contact" element={<Info title="Contact" text={`Questions about an order? Email ${CONTACT_EMAIL}.`} />} />
        <Route path="/login" element={<Auth key="login" mode="login" />} />
        <Route path="/signup" element={<Auth key="signup" mode="signup" />} />
        <Route path="/forgot" element={<Auth key="forgot" mode="forgot" />} />
        <Route path="/reset" element={<Auth key="reset" mode="reset" />} />
        <Route path="/app" element={<Protected><Dashboard /></Protected>} />
        <Route path="/admin" element={<Protected><Admin /></Protected>} />
        <Route path="*" element={<p className="p-8 text-center">Page not found. <Link to="/">Go home</Link></p>} />
      </Routes>
    </>
  );
}
