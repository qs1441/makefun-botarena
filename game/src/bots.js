// The bot interface and the four built-in reference bots. A bot is a plain object with a
// `bid(order, ctx)` function: it receives the visible order and its own state and returns one
// hidden integer bid, or null to pass. Every bot here is deterministic: the same order, state
// and seed always give the same bid, so the same duel always replays the same way.
//
// order: { size, ceiling, cost } — cost is 3 points per capacity unit.
// ctx: { capacityLeft, ordersLeft, scoreDiff, leg, rng } — rng is a seeded function that
// returns a number in [0, 1); only Zufall-fix uses it, so the other bots ignore it.
export const COST_PER_UNIT = 3;

/** A bid is valid only above cost, not above the ceiling, with enough capacity left. */
export function isValidBid(bid, order, capacityLeft) {
  return (
    Number.isInteger(bid) &&
    bid > order.cost &&
    bid <= order.ceiling &&
    capacityLeft >= order.size
  );
}

function bidIfValid(bid, order, capacityLeft) {
  return isValidBid(bid, order, capacityLeft) ? bid : null;
}

/** Sprint bids low to win volume: the cheapest bid above cost, whenever it can. */
export const Sprint = {
  id: 'sprint',
  name: 'Sprint',
  version: '1.0',
  tagline: 'Bids low to win volume',
  bid(order, ctx) {
    return bidIfValid(order.cost + 1, order, ctx.capacityLeft);
  },
};

/** Marge bids for margin: it takes a cut of the headroom between cost and ceiling. */
export const Marge = {
  id: 'marge',
  name: 'Marge',
  version: '1.0',
  tagline: 'Bids for margin',
  bid(order, ctx) {
    const margin = Math.max(2, Math.round(0.4 * (order.ceiling - order.cost)));
    return bidIfValid(Math.min(order.ceiling, order.cost + margin), order, ctx.capacityLeft);
  },
};

/**
 * Taktik adapts to remaining capacity and orders left: it skips low-headroom orders to
 * save capacity for orders worth winning, bids just under the rival's likely price on
 * the good ones, and spends freely in the last orders. v2.0 is bolder: it waits for
 * bigger headroom and takes a larger cut per order won.
 */
export function makeTaktik(version) {
  const bold = version === '2.0';
  const maxExtra = bold ? 5 : 3;
  const minHeadroom = bold ? 6 : 4;
  const lateOrders = bold ? 3 : 5;
  return {
    id: 'taktik',
    name: 'Taktik',
    version,
    tagline: bold
      ? 'Waits for big headroom, takes a bigger cut'
      : 'Saves capacity for orders worth winning',
    bid(order, ctx) {
      const headroom = order.ceiling - order.cost;
      if (headroom < minHeadroom && ctx.ordersLeft > lateOrders) return null;
      const bid = order.cost + Math.min(maxExtra, Math.max(1, headroom - 1));
      return bidIfValid(bid, order, ctx.capacityLeft);
    },
  };
}

export const Taktik = makeTaktik('1.0');
export const TaktikV2 = makeTaktik('2.0');

/** Zufall-fix is seeded pseudo-random: the same seed always bids the same way. */
export const ZufallFix = {
  id: 'zufall-fix',
  name: 'Zufall-fix',
  version: '1.0',
  tagline: 'Seeded pseudo-random bids',
  bid(order, ctx) {
    if (order.ceiling <= order.cost) return null;
    const bid = order.cost + 1 + Math.floor(ctx.rng() * (order.ceiling - order.cost));
    return bidIfValid(bid, order, ctx.capacityLeft);
  },
};

/** The four reference bots shipped with the app, in leaderboard order. */
export const BOTS = [Sprint, Marge, Taktik, ZufallFix];

/** Find a built-in bot by id, or null. */
export function botById(id) {
  if (id === 'taktik-2.0') return TaktikV2;
  return BOTS.find((bot) => bot.id === id) ?? null;
}
