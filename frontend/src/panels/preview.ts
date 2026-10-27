import { makeStub } from '../ui/stub';

export default makeStub({
  id: 'preview',
  title: 'Preview',
  icon: 'preview',
  order: 60,
  placement: 'page',
  watch: ['kit', 'template'],
  view: (st) => {
    if (!st.kit) return { title: 'Nothing to preview', text: 'Pick a kit and a template, and the promo they build plays here.', action: { label: 'Open Kits', run: (ctx) => ctx.go('kits') } };
    if (!st.template) return { title: 'Pick a template', text: 'The template says what the promo is made of.', action: { label: 'Open Templates', run: (ctx) => ctx.go('templates') } };
    return { title: 'Preview', text: 'The player opens here.' };
  },
});
