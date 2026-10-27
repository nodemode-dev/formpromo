import { makeStub } from '../ui/stub';

export default makeStub({
  id: 'style',
  title: 'Style',
  icon: 'style',
  order: 20,
  placement: 'page',
  watch: ['kit'],
  view: (st) =>
    st.kit
      ? { title: 'Style', text: 'Palette, type, motion and safe area open here.' }
      : { title: 'Style needs a kit', text: 'Palette, type, motion and safe area are set per kit.', action: { label: 'Open Kits', run: (ctx) => ctx.go('kits') } },
});
