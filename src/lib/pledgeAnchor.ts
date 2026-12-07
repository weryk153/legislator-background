import { createHash } from 'node:crypto';

export function pledgeAnchor(policyId: string, topic: string) {
  return 'pledge-' + createHash('sha256').update(JSON.stringify([policyId, topic])).digest('hex').slice(0, 16);
}
