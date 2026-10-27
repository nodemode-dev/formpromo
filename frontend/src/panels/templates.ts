import { makeStub } from '../ui/stub';

export default makeStub({
  id: 'templates',
  title: 'Templates',
  icon: 'templates',
  order: 40,
  placement: 'page',
  view: (st) => {
    if (!st.boot) return { title: 'Waiting for the engine', text: 'The templates appear as soon as the engine answers.' };
    return st.templates.length
      ? { title: `${st.templates.length} templates`, text: 'The gallery opens here.' }
      : { title: 'No templates found', text: 'The engine has no built-in or user templates to list. Start a blank one to begin.' };
  },
  watch: ['templates', 'template', 'conn'],
});
