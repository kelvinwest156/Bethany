import crypto from 'node:crypto';

/**
 * Cryptographically fair Fisher-Yates shuffle.
 */
export function secureShuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function solveMatching(uniqueIds, forbidden, unionByMember, preferCrossUnion) {
  const randomizedOrder = secureShuffle(uniqueIds);
  const assignment = new Map();
  const usedReceivers = new Set();
  let steps = 0;
  const MAX_STEPS = 50000;

  function backtrack(unassigned) {
    if (unassigned.length === 0) return true;
    if (++steps > MAX_STEPS) return false;

    let bestIdx = 0;
    let bestCandidates = null;

    for (let i = 0; i < unassigned.length; i++) {
      const giver = unassigned[i];
      const forbidSet = forbidden.get(giver);
      const candidates = [];
      for (const candidate of randomizedOrder) {
        if (!usedReceivers.has(candidate) && !forbidSet.has(candidate)) {
          candidates.push(candidate);
        }
      }
      if (candidates.length === 0) return false;
      if (!bestCandidates || candidates.length < bestCandidates.length) {
        bestCandidates = candidates;
        bestIdx = i;
        if (candidates.length === 1) break;
      }
    }

    const giver = unassigned[bestIdx];
    const remaining = unassigned.filter((_, idx) => idx !== bestIdx);

    let orderedCandidates = secureShuffle(bestCandidates);
    if (preferCrossUnion && unionByMember) {
      const giverUnion = unionByMember.get(giver);
      const diffUnion = orderedCandidates.filter((c) => unionByMember.get(c) !== giverUnion);
      const sameUnion = orderedCandidates.filter((c) => unionByMember.get(c) === giverUnion);
      orderedCandidates = [...diffUnion, ...sameUnion];
    }

    for (const receiver of orderedCandidates) {
      assignment.set(giver, receiver);
      usedReceivers.add(receiver);

      if (backtrack(remaining)) return true;

      assignment.delete(giver);
      usedReceivers.delete(receiver);
    }

    return false;
  }

  const solved = backtrack(randomizedOrder);
  return solved ? assignment : null;
}

/**
 * "The Star of Bethlehem" Matching Algorithm
 *
 * Computes a fair, random secret gift exchange assignment where:
 * 1. Nobody ever draws themselves (derangement).
 * 2. Every participant gives to exactly one person and receives from exactly one person.
 * 3. Bidirectional exclusion pairs (spouses, roommates, households) are strictly respected.
 * 4. Optional "Antioch Bridge" Cross-Union Mixing: pairs members across different campus
 *    sub-unions (GHAMSU, EPSU, ZISAM, Associates) whenever mathematically possible,
 *    or maximizes cross-union matches if one sub-union has >50% of participants.
 */
export function generateSecretMatches(participantIds, exclusions = [], options = {}) {
  const uniqueIds = [...new Set(participantIds)];
  const { crossUnionMode = false, unionByMember = null } = options;

  if (uniqueIds.length < 2) {
    return {
      ok: false,
      error: 'You need at least 2 registered members to cast lots for the gift exchange.',
    };
  }

  const baseForbidden = new Map();
  for (const id of uniqueIds) {
    baseForbidden.set(id, new Set([id]));
  }
  for (const pair of exclusions) {
    if (pair && pair.a && pair.b && baseForbidden.has(pair.a) && baseForbidden.has(pair.b)) {
      baseForbidden.get(pair.a).add(pair.b);
      baseForbidden.get(pair.b).add(pair.a);
    }
  }

  for (const id of uniqueIds) {
    const allowed = uniqueIds.filter((other) => !baseForbidden.get(id).has(other));
    if (allowed.length === 0) {
      return {
        ok: false,
        error:
          'Too many Household Guard exclusions leave at least one member with no valid match. Please remove one exclusion pair and try again.',
      };
    }
  }

  let assignment = null;
  let strictCrossUnionAchieved = false;

  // Attempt strict 100% cross-union matching first when Cross-Union Mixing is enabled
  if (crossUnionMode && unionByMember) {
    const strictForbidden = new Map();
    for (const id of uniqueIds) {
      const set = new Set(baseForbidden.get(id));
      const myUnion = unionByMember.get(id);
      if (myUnion) {
        for (const other of uniqueIds) {
          if (unionByMember.get(other) === myUnion) {
            set.add(other);
          }
        }
      }
      strictForbidden.set(id, set);
    }

    const strictFeasible = uniqueIds.every(
      (id) => uniqueIds.some((other) => !strictForbidden.get(id).has(other))
    );

    if (strictFeasible) {
      assignment = solveMatching(uniqueIds, strictForbidden, unionByMember, true);
      if (assignment) strictCrossUnionAchieved = true;
    }
  }

  // Standard matching (still preferring cross-union receivers when enabled)
  if (!assignment) {
    assignment = solveMatching(uniqueIds, baseForbidden, unionByMember, crossUnionMode);
  }

  if (!assignment) {
    return {
      ok: false,
      error:
        'Could not find a valid pairing with the current Household Guard exclusions. Try easing one exclusion rule.',
    };
  }

  const pairs = [];
  const seenReceivers = new Set();
  let crossUnionCount = 0;

  for (const giverId of uniqueIds) {
    const receiverId = assignment.get(giverId);
    if (!receiverId || giverId === receiverId || seenReceivers.has(receiverId)) {
      return { ok: false, error: 'Internal verification failed while matching. Please retry.' };
    }
    seenReceivers.add(receiverId);
    if (
      unionByMember &&
      unionByMember.get(giverId) &&
      unionByMember.get(receiverId) &&
      unionByMember.get(giverId) !== unionByMember.get(receiverId)
    ) {
      crossUnionCount++;
    }
    pairs.push({
      giverId,
      receiverId,
      openedAt: null,
      giftReady: false,
      thankYouNote: '',
      whispers: [],
    });
  }

  return {
    ok: true,
    assignments: pairs,
    crossUnionCount,
    strictCrossUnionAchieved,
  };
}

/**
 * "The 11th Hour Worker" (Matthew 20)
 * Splices a late-arriving church member cleanly into an already-drawn exchange.
 */
export function spliceLatecomer(existingAssignments, newMemberId, exclusions = []) {
  if (existingAssignments.some((a) => a.giverId === newMemberId)) {
    return { ok: false, error: 'This member is already part of the drawn exchange.' };
  }

  const forbidden = new Set();
  for (const pair of exclusions) {
    if (pair.a === newMemberId) forbidden.add(pair.b);
    if (pair.b === newMemberId) forbidden.add(pair.a);
  }

  const sortedCandidates = [...existingAssignments].sort((x, y) => {
    const scoreX = (x.openedAt ? 2 : 0) + (x.giftReady ? 4 : 0);
    const scoreY = (y.openedAt ? 2 : 0) + (y.giftReady ? 4 : 0);
    return scoreX - scoreY;
  });

  const validCandidates = sortedCandidates.filter(
    (edge) =>
      edge.giverId !== newMemberId &&
      edge.receiverId !== newMemberId &&
      !forbidden.has(edge.giverId) &&
      !forbidden.has(edge.receiverId)
  );

  if (validCandidates.length === 0) {
    return {
      ok: false,
      error:
        'Could not splice latecomer without breaking exclusion rules. Consider resetting and re-drawing.',
    };
  }

  const bestScore =
    (validCandidates[0].openedAt ? 2 : 0) + (validCandidates[0].giftReady ? 4 : 0);
  const topTier = validCandidates.filter(
    (e) => (e.openedAt ? 2 : 0) + (e.giftReady ? 4 : 0) === bestScore
  );
  const chosen = topTier[crypto.randomInt(0, topTier.length)];

  const previousReceiverId = chosen.receiverId;
  const affectedGiverWasOpened = Boolean(chosen.openedAt);

  const updated = existingAssignments.map((a) => {
    if (a.giverId === chosen.giverId) {
      return {
        ...a,
        receiverId: newMemberId,
        openedAt: null,
        giftReady: false,
      };
    }
    return a;
  });

  updated.push({
    giverId: newMemberId,
    receiverId: previousReceiverId,
    openedAt: null,
    giftReady: false,
    thankYouNote: '',
    whispers: [],
  });

  return {
    ok: true,
    assignments: updated,
    affectedGiverId: chosen.giverId,
    affectedGiverWasOpened,
  };
}
