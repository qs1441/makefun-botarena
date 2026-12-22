// The duel engine: sealed-bid delivery orders, played twice with the seats swapped.
// Pure functions, no browser and no clock in here, so the same seed and the same two bots
// always produce exactly the same duel log. A duel has 30 orders; each order needs 1 to 5
// capacity units and pays at most 8 to 28 points. Each bot starts with 24 capacity units.
// On every order both bots see the size, the price ceiling and their own remaining capacity
// and submit one hidden integer bid, or pass. A bid is valid only above the bot's cost
// (3 points per capacity unit) and not above the ceiling, with enough capacity left. The
// lowest valid bid wins the order; on equal bids seat A has fixed priority. The winner
// spends the capacity and earns its own bid minus its cost. An order with no valid bid
// goes to nobody. Each bot starts each of the two legs with 24 capacity units again.
import { createRandom, fnv1aHex } from './random.js';
import { isValidBid } from './bots.js';

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const SEAT_PRIORITY = 'A';

/** The 30 orders of a duel, drawn from the seed alone. */
export function generateOrders(seed) {
  const rng = createRandom(seed);
  const orders = [];
  for (let index = 0; index < ORDERS_PER_DUEL; index += 1) {
    const size = 1 + Math.floor(rng() * 5);
    const ceiling = 8 + Math.floor(rng() * 21);
    orders.push({ index, size, ceiling, cost: size * 3 });
  }
  return orders;
}

function playLeg(botA, botB, orders, seed, leg) {
  let capA = START_CAPACITY;
  let capB = START_CAPACITY;
  let scoreA = 0;
  let scoreB = 0;
  const played = [];
  for (const order of orders) {
    const ordersLeft = ORDERS_PER_DUEL - order.index;
    const rngA = createRandom(seed * 31 + leg * 7 + order.index * 2 + 1);
    const rngB = createRandom(seed * 31 + leg * 7 + order.index * 2 + 2);
    const bidA = botA.bid(order, { capacityLeft: capA, ordersLeft, scoreDiff: scoreA - scoreB, leg, rng: rngA });
    const bidB = botB.bid(order, { capacityLeft: capB, ordersLeft, scoreDiff: scoreB - scoreA, leg, rng: rngB });
    const validA = isValidBid(bidA, order, capA);
    const validB = isValidBid(bidB, order, capB);
    let winner = null;
    let reason = '';
    if (!validA && !validB) {
      reason = 'No valid bid — order goes to nobody';
    } else if (validA && !validB) {
      winner = 'A';
      reason = `${botA.name} bid ${bidA}; ${botB.name} passed or bid invalid`;
    } else if (validB && !validA) {
      winner = 'B';
      reason = `${botB.name} bid ${bidB}; ${botA.name} passed or bid invalid`;
    } else if (bidA < bidB) {
      winner = 'A';
      reason = `Lowest valid bid wins: ${botA.name} ${bidA} beats ${botB.name} ${bidB}`;
    } else if (bidB < bidA) {
      winner = 'B';
      reason = `Lowest valid bid wins: ${botB.name} ${bidB} beats ${botA.name} ${bidA}`;
    } else {
      winner = 'A';
      reason = `Tie at ${bidA} — fixed seat priority: seat A wins`;
    }
    if (winner === 'A') {
      capA -= order.size;
      scoreA += bidA - order.cost;
    } else if (winner === 'B') {
      capB -= order.size;
      scoreB += bidB - order.cost;
    }
    played.push({
      index: order.index, size: order.size, ceiling: order.ceiling, cost: order.cost,
      bidA: validA ? bidA : null, bidB: validB ? bidB : null,
      validA, validB, winner, reason, capA, capB, scoreA, scoreB,
    });
  }
  return { leg, seatA: botA.id, seatB: botB.id, orders: played, scoreA, scoreB };
}

/** Play a full duel: the same 30 orders twice, seats swapped the second time. */
export function playDuel(botA, botB, seed) {
  const orders = generateOrders(seed);
  const leg1 = playLeg(botA, botB, orders, seed, 1);
  const leg2 = playLeg(botB, botA, orders, seed, 2);
  const totalA = leg1.scoreA + leg2.scoreB;
  const totalB = leg1.scoreB + leg2.scoreA;
  const winner = totalA > totalB ? 'A' : totalB > totalA ? 'B' : 'draw';
  const log = {
    seed, seatPriority: SEAT_PRIORITY, ordersPerDuel: ORDERS_PER_DUEL, startCapacity: START_CAPACITY,
    botA: { id: botA.id, name: botA.name, version: botA.version },
    botB: { id: botB.id, name: botB.name, version: botB.version },
    legs: [leg1, leg2], totalA, totalB, winner,
  };
  log.hash = fnv1aHex(JSON.stringify({ ...log, hash: undefined }));
  return log;
}

/** Round-robin of all bots: each pair, both seat orders, fixed seeds. */
export function computeLeaderboard(bots) {
  const rows = new Map(bots.map((bot) => [bot.id, {
    id: bot.id, name: bot.name, version: bot.version, wins: 0, draws: 0, losses: 0,
    points: 0, scoreFor: 0, duels: 0,
  }]));
  let seed = 11;
  for (let i = 0; i < bots.length; i += 1) {
    for (let j = i + 1; j < bots.length; j += 1) {
      for (const [first, second] of [[bots[i], bots[j]], [bots[j], bots[i]]]) {
        const duel = playDuel(first, second, seed);
        seed += 1;
        const rowA = rows.get(first.id);
        const rowB = rows.get(second.id);
        rowA.duels += 1;
        rowB.duels += 1;
        rowA.scoreFor += duel.totalA;
        rowB.scoreFor += duel.totalB;
        if (duel.winner === 'A') { rowA.wins += 1; rowA.points += 3; rowB.losses += 1; }
        else if (duel.winner === 'B') { rowB.wins += 1; rowB.points += 3; rowA.losses += 1; }
        else { rowA.draws += 1; rowB.draws += 1; rowA.points += 1; rowB.points += 1; }
      }
    }
  }
  const table = [...rows.values()].map((row) => ({
    ...row, avgScore: row.duels === 0 ? 0 : row.scoreFor / row.duels,
  }));
  table.sort((a, b) => b.points - a.points || b.avgScore - a.avgScore);
  return table;
}

/**
 * Version comparison: run bot version X and version Y against the same three opponents
 * on the same seeds, and list the orders where the result changed.
 */
export function compareVersions(botX, botY, opponents, seeds) {
  const perOpponent = [];
  const changedOrders = [];
  for (const opponent of opponents) {
    let totalX = 0;
    let totalY = 0;
    for (const seed of seeds) {
      const duelX = playDuel(botX, opponent, seed);
      const duelY = playDuel(botY, opponent, seed);
      totalX += duelX.totalA;
      totalY += duelY.totalA;
      for (let leg = 0; leg < 2; leg += 1) {
        for (let o = 0; o < ORDERS_PER_DUEL; o += 1) {
          const wx = duelX.legs[leg].orders[o].winner;
          const wy = duelY.legs[leg].orders[o].winner;
          const winnerX = wx === 'A' ? botX.name : wx === 'B' ? opponent.name : null;
          const winnerY = wy === 'A' ? botY.name : wy === 'B' ? opponent.name : null;
          if (winnerX !== winnerY) {
            changedOrders.push({
              opponent: opponent.name, seed, leg: leg + 1, order: o + 1,
              winnerX, winnerY,
            });
          }
        }
      }
    }
    perOpponent.push({ opponent: opponent.name, totalX, totalY, diff: totalY - totalX });
  }
  return {
    botX: { id: botX.id, name: botX.name, version: botX.version },
    botY: { id: botY.id, name: botY.name, version: botY.version },
    seeds, perOpponent, changedOrders,
    totalDiff: perOpponent.reduce((sum, row) => sum + row.diff, 0),
  };
}

/** A duel log as JSON text, for export; importDuelLog parses it back. */
export function exportDuelLog(log) {
  return JSON.stringify(log, null, 2);
}

/** Parse an exported duel log; throws on anything that is not one. */
export function importDuelLog(text) {
  const log = JSON.parse(text);
  if (!log || typeof log.seed !== 'number' || !Array.isArray(log.legs) || log.legs.length !== 2) {
    throw new Error('Not a BotArena duel log: it needs a seed and two legs');
  }
  for (const leg of log.legs) {
    if (!Array.isArray(leg.orders) || leg.orders.length !== ORDERS_PER_DUEL) {
      throw new Error('Not a BotArena duel log: each leg needs 30 orders');
    }
  }
  return log;
}
