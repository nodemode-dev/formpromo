import { makeStub } from '../ui/stub';

export default makeStub({
  id: 'outputs',
  title: 'Outputs',
  icon: 'outputs',
  order: 70,
  placement: 'page',
  watch: ['kit', 'template'],
  view: (st) => {
    if (!st.kit) return { title: 'Nothing to export', text: 'Pick a kit and a template, then export to FormCut, FormVFX or FormEncoder, or render the film.', action: { label: 'Open Kits', run: (ctx) => ctx.go('kits') } };
    if (!st.template) return { title: 'Pick a template', text: 'The template says what to export.', action: { label: 'Open Templates', run: (ctx) => ctx.go('templates') } };
    return { title: 'Outputs', text: 'The four outputs open here.' };
  },
});
