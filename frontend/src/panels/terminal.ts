import { makeStub } from '../ui/stub';

export default makeStub({
  id: 'terminal',
  title: 'Terminal',
  icon: 'terminal',
  order: 90,
  placement: 'dock',
  watch: ['conn'],
  view: () => ({ title: 'No terminal is open', text: 'Start a shell, or Claude Code, Codex or Cursor, in the agent folder where FormPromo is already loaded.' }),
});
