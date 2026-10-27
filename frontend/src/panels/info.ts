import { makeStub } from '../ui/stub';

export default makeStub({
  id: 'info',
  title: 'Info and claims',
  icon: 'info',
  order: 30,
  placement: 'page',
  watch: ['kit'],
  view: (st) =>
    st.kit
      ? { title: 'Info and claims', text: 'The product, its claims and their sources open here.' }
      : { title: 'Info needs a kit', text: 'The product, its claims and their sources are set per kit.', action: { label: 'Open Kits', run: (ctx) => ctx.go('kits') } },
});
