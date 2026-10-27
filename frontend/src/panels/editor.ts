import { makeStub } from '../ui/stub';

export default makeStub({
  id: 'editor',
  title: 'Template editor',
  icon: 'editor',
  order: 50,
  placement: 'page',
  watch: ['template'],
  view: (st) =>
    st.template
      ? { title: st.template.name, text: 'Scenes, cuts and timing open here.' }
      : { title: 'Pick a template', text: 'Duplicate a built-in template or start a blank one, then edit it here.', action: { label: 'Open Templates', run: (ctx) => ctx.go('templates') } },
});
