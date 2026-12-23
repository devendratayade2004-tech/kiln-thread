import { Link } from 'react-router-dom';

const features = [['Handmade goods', 'Pottery, textiles and wood.'], ['Secure accounts', 'Email or Google sign-in.'], ['Order history', 'See every order you place.']];
const faq = [['What does delivery cost?', '₹99, and free from ₹1,499.'], ['How do I pay?', 'Cash on delivery.'], ['Is there a membership fee?', 'No. Accounts are free; you pay only for what you order.']];

export default function Landing() {
  return (
    <main className="mx-auto max-w-4xl space-y-10 p-4">
      <nav className="flex justify-between"><b>Kiln &amp; Thread</b><Link to="/login">Log in</Link></nav>
      <header className="rounded-t-[8rem] rounded-b-xl border-b-8 border-amber-400 bg-blue-800 px-4 py-16 text-center text-white">
        <h1 className="mb-4 text-4xl font-bold">Made by hand, used every day</h1>
        <Link className="btn !bg-white !text-blue-900" to="/signup">Create account</Link>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">{features.map(([t, d]) => <div className="card" key={t}><h2 className="font-bold">{t}</h2><p>{d}</p></div>)}</section>
      <section><h2 className="text-2xl font-bold">Pricing and FAQ</h2>{faq.map(([q, a]) => <details className="card mt-2" key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
    </main>
  );
}
