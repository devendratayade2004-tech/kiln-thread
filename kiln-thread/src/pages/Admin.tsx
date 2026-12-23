import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Loading, supabase, useAuth, type Product } from '../lib';

type Row = Product & { active: boolean };

export default function Admin() {
  const userId = useAuth().session!.user.id;
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    // Guard for navigation only. RLS is what blocks non-admin writes.
    const me = await supabase.from('profiles').select('role').eq('id', userId).single();
    const list = await supabase.from('products').select('*').order('name');
    if (me.error || list.error) setMessage((me.error ?? list.error)!.message);
    setRows((list.data ?? []) as Row[]);
    setAdmin(me.data?.role === 'admin');
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function change(id: string, values: Partial<Row>) {
    const { error } = await supabase.from('products').update(values).eq('id', id);
    setMessage(error?.message ?? 'Saved.');
    await load();
  }

  async function upload(id: string, file?: File) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setMessage('Choose an image under 2 MB.');
    setBusy(id);
    const path = `${crypto.randomUUID()}.${file.name.split('.').pop()}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file);
    if (error) setMessage(error.message);
    else await change(id, { image_url: supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl });
    setBusy('');
  }

  function save(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name')).trim();
    const price = Number(f.get('price'));
    if (!name || !(price > 0)) return setMessage('Enter a name and a price above zero.');
    void change(id, { name, price });
  }

  if (admin === null) return <Loading />;
  if (!admin) return <Navigate to="/app" replace />;

  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4">
      <header className="flex justify-between"><h1 className="text-2xl font-bold">Manage products</h1><Link to="/app">Back to shop</Link></header>
      <p role="alert" className="font-semibold">{message}</p>
      {rows.length === 0 ? <p>No products yet. Add one from the shop page.</p> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead><tr><th>Name and price (₹)</th><th>In shop</th><th>Image</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-slate-200">
                  <td className="p-2">
                    <form onSubmit={(e) => save(e, p.id)} className="flex gap-2">
                      <input name="name" aria-label="Name" defaultValue={p.name} maxLength={80} required />
                      <input name="price" aria-label="Price" type="number" min="1" step="0.01" defaultValue={p.price} className="!w-28" required />
                      <button className="btn">Save</button>
                    </form>
                  </td>
                  <td className="p-2"><button onClick={() => change(p.id, { active: !p.active })}>{p.active ? 'Yes (hide)' : 'No (show)'}</button></td>
                  <td className="space-y-1 p-2">
                    {p.image_url ? <img src={p.image_url} alt={p.name} className="h-16 w-20 rounded object-cover" /> : <p>No image</p>}
                    <input type="file" aria-label={`Image for ${p.name}`} accept="image/jpeg,image/png,image/webp" disabled={busy === p.id} onChange={(e) => upload(p.id, e.target.files?.[0])} />
                    {busy === p.id && <p>Uploading…</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
