import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loading, supabase, useAuth, type Order, type Product } from '../lib';

const STATUSES = ['Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const done = (status: string) => status === 'Delivered' || status === 'Cancelled';
type TrackedOrder = Order & { status: string };

export default function Dashboard() {
  const user = useAuth().session!.user;
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [admin, setAdmin] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const [p, o, r] = await Promise.all([
      supabase.from('products').select('*').eq('active', true).order('name'),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('role').eq('id', user.id).single(),
    ]);
    const error = p.error ?? o.error ?? r.error;
    if (error) setMessage(error.message);
    setProducts((p.data ?? []) as Product[]);
    setOrders((o.data ?? []) as Order[]);
    setAdmin(r.data?.role === 'admin');
    setLoading(false);
  }, [user.id]);
  useEffect(() => { void load(); }, [load]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const el = e.currentTarget;
    const f = new FormData(el);
    const row = { name: String(f.get('name')).trim(), description: String(f.get('description')).trim(), price: Number(f.get('price')) };
    if (!row.name || !(row.price > 0)) return setMessage('Enter a name and a price above zero.');
    const file = f.get('image') as File;
    let image_url = editing?.image_url ?? null;
    if (file.size > 0) {
      if (file.size > 2 * 1024 * 1024) return setMessage('Choose an image under 2 MB.');
      const path = `${crypto.randomUUID()}.${file.name.split('.').pop()}`;
      const upload = await supabase.storage.from('product-images').upload(path, file);
      if (upload.error) return setMessage(upload.error.message);
      image_url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
    }
    const { error } = editing
      ? await supabase.from('products').update({ ...row, image_url }).eq('id', editing.id)
      : await supabase.from('products').insert({ ...row, image_url });
    setMessage(error?.message ?? 'Product saved.');
    if (!error) { el.reset(); setEditing(null); await load(); }
  }

  // "Delete" hides the product, so past orders stay readable.
  async function remove(id: string) {
    if (!confirm('Remove this product?')) return;
    const { error } = await supabase.from('products').update({ active: false }).eq('id', id);
    setMessage(error?.message ?? 'Product removed.');
    await load();
  }

  async function order(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (key: string) => String(f.get(key) ?? '').trim();
    // Saved as one line of text, so the database does not need to change.
    const address = [get('fullName'), get('phone'), get('street'), get('landmark'), get('city'), `${get('state')} - ${get('pin')}`]
      .filter(Boolean).join(', ');
    setBusy(true);
    // Prices and totals are calculated in the database, never trusted from the browser.
    const { error } = await supabase.rpc('place_order', { cart, delivery: address });
    setBusy(false);
    setMessage(error?.message ?? 'Order placed.');
    if (!error) { setCart({}); void load(); }
  }

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from('orders').update({ status }).eq('id', id);
    setMessage(error?.message ?? 'Status updated.');
    await load();
  }

  if (loading) return <Loading />;
  const count = Object.values(cart).reduce((a, b) => a + b, 0);

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div><b>{user.email}</b><p>{admin ? 'Admin' : 'Customer'}</p></div>
        {admin && <a className="btn" href="/admin">Manage products</a>}
        <button className="btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </header>
      <p role="alert" className="font-semibold">{message}</p>

      {admin && (
        <form key={editing?.id ?? 'new'} onSubmit={save} className="card space-y-2">
          <h2 className="font-bold">{editing ? 'Edit product' : 'Add product'}</h2>
          <input name="name" placeholder="Name" defaultValue={editing?.name} maxLength={80} required />
          <input name="description" placeholder="Description" defaultValue={editing?.description} maxLength={300} />
          <input name="price" type="number" min="1" step="0.01" placeholder="Price (₹)" defaultValue={editing?.price} required />
          <label className="block">Photo (under 2 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" /></label>
          <button className="btn">Save product</button>
          {editing && <button type="button" className="ml-3" onClick={() => setEditing(null)}>Cancel</button>}
        </form>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        {products.length === 0 && <p>No products yet.</p>}
        {products.map((p) => (
          <article className="card space-y-2" key={p.id}>
            {p.image_url
              ? <img src={p.image_url} alt={p.name} loading="lazy" className="h-40 w-full rounded-lg object-cover" />
              : <div className="grid h-40 place-items-center rounded-lg bg-slate-100 text-slate-500">No photo</div>}
            <h2 className="font-bold">{p.name}</h2><p>{p.description}</p><p>₹{p.price}</p>
            <button className="btn" onClick={() => setCart({ ...cart, [p.id]: Math.min((cart[p.id] ?? 0) + 1, 20) })}>Add to cart {cart[p.id] ? `(${cart[p.id]})` : ''}</button>
            {admin && <div className="flex gap-4"><button onClick={() => setEditing(p)}>Edit</button><button onClick={() => remove(p.id)}>Delete</button></div>}
          </article>
        ))}
      </section>

      {(
        <form onSubmit={order} className="card space-y-2">
          <h2 className="font-bold">Checkout: {count} item(s), cash on delivery</h2>
          <p>Delivery is ₹99, free from ₹1,499.</p>
          <fieldset className="grid gap-3 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
            <legend className="px-2 font-bold">Delivery address</legend>
            <label>Full name<input name="fullName" autoComplete="name" maxLength={60} required /></label>
            <label>Mobile number<input name="phone" type="tel" autoComplete="tel-national" pattern="[0-9]{10}" title="10 digits" required /></label>
            <label className="sm:col-span-2">House number and street<input name="street" autoComplete="address-line1" maxLength={120} required /></label>
            <label className="sm:col-span-2">Landmark (optional)<input name="landmark" autoComplete="address-line2" maxLength={80} /></label>
            <label>City<input name="city" autoComplete="address-level2" maxLength={50} required /></label>
            <label>State<input name="state" autoComplete="address-level1" maxLength={50} required /></label>
            <label>PIN code<input name="pin" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{6}" title="6 digits" required /></label>
          </fieldset>
          <button className="btn" disabled={busy || count === 0}>{busy ? 'Placing order…' : 'Place order'}</button>
          <button type="button" className="ml-3" onClick={() => setCart({})}>Empty cart</button>
        </form>
      )}

      {(['Current', 'Previous'] as const).map((group) => {
        const list = (orders as TrackedOrder[]).filter((o) => done(o.status) === (group === 'Previous'));
        return (
          <section key={group}>
            <h2 className="text-xl font-bold">{group} orders</h2>
            {list.length === 0 && <p>No {group.toLowerCase()} orders.</p>}
            {list.map((o) => (
              <div className="card mt-2 space-y-1" key={o.id}>
                <p className="font-bold">Order #{o.id.slice(0, 8)} on {new Date(o.created_at).toLocaleDateString('en-IN')}: ₹{o.total}</p>
                <p>{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</p>
                <p className="text-sm">{o.address}</p>
                <p>Status: <b>{o.status}</b>{o.status === 'Delivered' ? ' (received)' : o.status === 'Cancelled' ? '' : ' (not received yet)'}</p>
                {admin && (
                  <label className="block">Update status
                    <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value)}>
                      {STATUSES.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </label>
                )}
              </div>
            ))}
          </section>
        );
      })}
    </main>
  );
}
