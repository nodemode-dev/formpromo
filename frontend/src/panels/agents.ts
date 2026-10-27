import { makeStub } from '../ui/stub';

const POLICY = {
  ask: 'FormPromo asks before an agent uses it.',
  allowed: 'Any agent on this computer may use FormPromo.',
  blocked: 'No agent may use FormPromo.',
} as const;

export default makeStub({
  id: 'agents',
  title: 'Agents',
  icon: 'agents',
  order: 80,
  placement: 'page',
  watch: ['agents', 'conn'],
  view: (st) => ({ title: 'Agents', text: `${POLICY[st.agents.policy]} Clients, activity and install open here.` }),
});
