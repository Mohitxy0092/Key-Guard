/** Risk actions are independent from the distance scoring engine. */
export function decideSessionPolicy(currentRisk, { consecutiveHigh = 0, stepUpRequired = false } = {}) {
  if (currentRisk === 'inconclusive') {
    return { consecutiveHigh, stepUpRequired, actionTaken: 'wait', revoke: false };
  }
  if (currentRisk === 'low') {
    return { consecutiveHigh: 0, stepUpRequired, actionTaken: 'none', revoke: false };
  }
  if (currentRisk === 'medium') {
    return { consecutiveHigh: 0, stepUpRequired: true, actionTaken: 'verify', revoke: false };
  }
  if (currentRisk === 'high') {
    const count = consecutiveHigh + 1;
    return { consecutiveHigh: count, stepUpRequired,
      actionTaken: count >= 2 ? 'logout' : 'log', revoke: count >= 2 };
  }
  throw new Error('Invalid risk level');
}
