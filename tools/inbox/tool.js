import { long, makeTool } from '../../core/fields.js';
import { live } from '../../core/records.js';

export default makeTool({
  id: 'inbox', title: 'Inbox',
  fields: [long('text', 'Shared text', { required: true, max: 2000 })],
  summary: (records) => {
    const n = live(records).length;
    return n ? `${n} to sort` : 'Nothing waiting';
  },
});
