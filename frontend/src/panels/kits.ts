import { makeStub } from '../ui/stub';

export default makeStub({
  id: 'kits',
  title: 'Kits',
  icon: 'kits',
  order: 10,
  placement: 'page',
  watch: ['kit', 'kits'],
  view: (st) =>
    st.kit
      ? { title: st.kit.name || st.kit.id, text: `${st.kit.assets.length} assets and ${st.kit.info.claims.length} claims. The library opens here.` }
      : {
          title: st.kits.length ? 'Pick a kit' : 'No kit yet',
          text: st.kits.length ? 'Choose a kit from the switcher above, or make a new one.' : 'A kit holds the images, video and music for one promo, with a licence for every file.',
          action: {
            label: 'Create a kit',
            async run(ctx) {
              const r = await ctx.dialogs.form({
                title: 'New kit',
                ok: 'Create',
                fields: [
                  { name: 'name', label: 'Name', required: true, placeholder: 'formvis' },
                  { name: 'id', label: 'Id', required: true, pattern: /^[a-z][a-z0-9-]{0,31}$/, error: 'Lowercase letters, digits and hyphens, starting with a letter', placeholder: 'formvis' },
                  { name: 'product', label: 'Product', placeholder: 'Same as the name' },
                ],
              });
              if (!r) return;
              try {
                await ctx.store.createKit({ id: String(r.id), name: String(r.name), product: String(r.product) || undefined });
              } catch (e) {
                ctx.toast(e instanceof Error ? e.message : String(e), 'error');
              }
            },
          },
        },
});
