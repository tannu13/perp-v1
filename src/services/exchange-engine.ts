import {
  ConflictError,
  InvalidRequestError,
  NotFoundError,
  UnauthorizedError,
} from "../errors/custom-errors";
import type {
  TFill,
  TOpenOrder,
  TOrder,
  TOrderbook,
  TOrderType,
  TPosition,
  TPositionType,
  TStore,
  TUser,
} from "../store";
import * as bcrypt from "bcrypt";
import { createToken } from "../utils/auth";
import type { TCreateOrderSchema } from "../types/engine-schema";

export function createEngine(store: TStore) {
  const getNextUserId = () => {
    return ++store.lastUserId;
  };
  const getNextOrderId = () => {
    return ++store.lastOrderId;
  };

  const getUserById = (userId: number) => {
    return store.users.find((user) => user.userId === userId);
  };
  const getUserByName = (username: string) => {
    return store.users.find((user) => user.username === username);
  };
  const addNewUser = (username: string, hashedPassword: string) => {
    const userId = getNextUserId();
    const newUser: TUser = {
      userId,
      username,
      password: hashedPassword,
      collateral: {
        // seed some
        available: 1000,
        locked: 0,
      },
      orders: [],
      positions: [],
    };
    store.users.push(newUser);
    return newUser;
  };

  const registerUser = async (username: string, password: string) => {
    const alreadyHasUser = getUserByName(username);
    if (alreadyHasUser) {
      throw new ConflictError();
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = addNewUser(username, hashedPassword);

    return {
      user: newUser,
      token: createToken({
        userId: newUser.userId,
        username,
      }),
    };
  };

  const loginUser = async (username: string, password: string) => {
    const user = getUserByName(username);
    if (!user) {
      throw new UnauthorizedError("Invalid credentials");
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      throw new UnauthorizedError("Invalid credentials");
    }

    return {
      token: createToken({
        userId: user.userId,
        username: user.username,
      }),
      user,
    };
  };

  const onramp = (userId: number, amount: number) => {
    const user = getUserById(userId);
    if (!user) {
      throw new NotFoundError();
    }

    user.collateral.available += amount;
    return user.collateral.available;
  };

  // for price priority
  const getNextBestAskPrice = (asks: TOrderbook["asks"], startFrom = -1) => {
    let minPrice = Infinity;

    for (const [price, ask] of Object.entries(asks)) {
      const currentPrice = Number(price);
      if (
        minPrice > currentPrice &&
        currentPrice > startFrom &&
        ask.availableQty > 0
      ) {
        minPrice = currentPrice;
      }
    }

    return minPrice === Infinity ? null : minPrice;
  };

  // for price priority
  const getNextBestBidPrice = (
    bids: TOrderbook["bids"],
    startFrom = Infinity,
  ) => {
    let maxPrice = -Infinity;

    for (const [price, bid] of Object.entries(bids)) {
      const currentPrice = Number(price);
      if (
        currentPrice > maxPrice &&
        startFrom > currentPrice &&
        bid.availableQty > 0
      ) {
        maxPrice = currentPrice;
      }
    }

    return maxPrice === -Infinity ? null : maxPrice;
  };

  // for time priority
  const getFirstCreatedOrder = (openOrders: TOpenOrder[]) => {
    if (openOrders.length < 1) return null;
    let firstOrder: TOpenOrder = openOrders[0]!;
    let minIndex = 0;
    for (let i = 1; i < openOrders.length; i++) {
      const currentOrder = openOrders[i]!;
      if (firstOrder.createdAt > currentOrder.createdAt) {
        firstOrder = openOrders[i]!;
        minIndex = i;
      }
    }

    return {
      orderIndex: minIndex,
      order: firstOrder,
    };
  };

  const createOrder = (payload: Omit<TOrder, "orderId" | "status">) => {
    // { orderId: 1, market: "SOL", type: "LONG", qty: 10, margin: 500, orderType: "limit", price: 90, status: "filled" }
    const orderId = getNextOrderId();
    const { market, type, qty, margin, price, orderType } = payload;
    const order: TOrder = {
      ...payload,
      orderId,
      status: "open",
    };

    return order;
  };

  const getUserOrderById = (user: TUser, orderId: number) => {
    const orderIndex = user.orders.findIndex(
      (order) => order.orderId === orderId,
    );

    return {
      orderIndex: orderIndex,
      order: user.orders[orderIndex]!,
    };
  };

  const createFill = ({
    maker,
    taker,
    market,
    qty,
    price,
    long,
    short,
  }: TFill) => {
    // { maker: 1, taker: 2, market: "SOL", qty: 10, price: 90, long: 1, short: 2}
    const fill: TFill = {
      maker,
      taker,
      market,
      qty,
      price,
      long,
      short,
    };

    store.fills.push(fill);
    return fill;
  };

  const getMarketPosition = (positions: TPosition[], market: string) => {
    const position = positions.find((pos) => pos.market === market);
    return !position ? null : position;
  };

  const calculateRelativeMargin = (
    totalMargin: number,
    totalQty: number,
    filledQty: number,
  ) => {
    return (totalMargin / totalQty) * filledQty;
  };

  type TPriceData = { qty: number; price: number };
  const calculateWeightedAveragePrice = (
    pastData: TPriceData,
    newData: TPriceData,
  ) => {
    const pastTotal = pastData.qty * pastData.price;
    const newTotal = newData.qty * newData.price;
    const totalPrice = pastTotal + newTotal;
    const totalQty = pastData.qty + newData.qty;

    return +(totalPrice / totalQty).toFixed(2);
  };

  const calculateLiquidationPrice = ({
    margin,
    qty,
    type,
    averagePrice,
  }: {
    margin: number;
    qty: number;
    type: TPositionType;
    averagePrice: number;
  }) => {
    // liquidationPrice wud need to be calculated through
    /**
     * margin = 25
     * Maintenance Margin = 10%
     * Max Allowed Loss = 25 - 2.50 (10% of margin) = 22.50
     * liquidationPrice = averagePrice -/+ (Max Allowed Loss/qty)
     *                                  ^ depending on if it is LONG - or SHORT +
     */
    // there's a buffer of 10% b/w total bankruptcy price and liquidation price
    const maintenanceMarginPercentage = 0.01; // 10%
    const maintenanceMarginAmt = maintenanceMarginPercentage * margin;

    const maxAllowedLoss = margin - maintenanceMarginAmt;
    const maxAllowedLossPerUnit = maxAllowedLoss / qty;

    return type === "LONG"
      ? averagePrice - maxAllowedLossPerUnit
      : averagePrice + maxAllowedLossPerUnit;
  };
  const createPosition = (
    user: TUser,
    payload: Omit<TPosition, "liquidationPrice">,
  ) => {
    // { market: "SOL", type: "LONG", qty: 10, margin: 500, liquidationPrice: 80, averagePrice: 90 },
    // one market can have only one entry in positions - this is called One-Way Position Netting

    const { market, type, qty, margin, averagePrice } = payload;

    const existingPosition = getMarketPosition(user.positions, market);
    if (!existingPosition) {
      const liquidationPrice = calculateLiquidationPrice({
        margin,
        qty,
        type,
        averagePrice,
      });
      const newPosition: TPosition = { ...payload, liquidationPrice };
      user.positions.push(newPosition);
      return newPosition;
    } else {
      // existingPosition exists
      // td:: here calcs needs to do done for one-way position netting explained at the start of this function. margin would be added to the existing.
      const newAveragePrice = calculateWeightedAveragePrice(
        { qty: existingPosition.qty, price: existingPosition.averagePrice },
        { qty, price: averagePrice },
      );
      existingPosition.qty += qty;
      existingPosition.margin += margin;
      existingPosition.averagePrice = newAveragePrice;
      existingPosition.liquidationPrice = calculateLiquidationPrice({
        margin: existingPosition.margin,
        qty: existingPosition.qty,
        type,
        averagePrice: existingPosition.averagePrice,
      });

      return existingPosition;
    }
  };

  const matchLimitLongOrder = (
    currentOrder: TOrder,
    orderbook: TOrderbook,
    userForCurrentOrder: TUser,
  ) => {
    let bestNextPrice = getNextBestAskPrice(orderbook.asks);
    let remainingQty = currentOrder.qty;
    // for creating an open order at the end if whole order was not filled
    let filledQtyForCurrentOrder = 0;
    // for position's average price
    let totalPriceForCurrentOrder = 0;
    while (
      remainingQty > 0 &&
      bestNextPrice &&
      bestNextPrice <= currentOrder.price
    ) {
      const asks = orderbook.asks[`${bestNextPrice}`]!;
      if (asks.availableQty <= 0) {
        // td:: maybe delete this entry, though this seems an edge case as this might not happen. i'll be removing this ask when i reduce the availableQty and check if it is less than equal to 0. check back after the implementation
        bestNextPrice = getNextBestAskPrice(orderbook.asks, bestNextPrice);
        continue;
      }

      let firstOrderData = getFirstCreatedOrder(asks.openOrders);
      while (firstOrderData) {
        let shouldBreak = false;
        const { orderIndex: restingOpenOrderIndex, order: restingOpenOrder } =
          firstOrderData;
        const availableQty = restingOpenOrder.qty - restingOpenOrder.filledQty;
        const fill = createFill({
          maker: restingOpenOrder.userId,
          taker: userForCurrentOrder.userId,
          market: currentOrder.market,
          qty: 0, // <- will update it later in the conditionals
          price: bestNextPrice,
          long: userForCurrentOrder.userId,
          short: restingOpenOrder.userId,
        });

        const userOfRestingOpenOrder = getUserById(restingOpenOrder.userId)!;
        const { order: userRestingOrder } = getUserOrderById(
          userOfRestingOpenOrder,
          restingOpenOrder.orderId,
        );

        if (availableQty > remainingQty) {
          // the current order can be filled - restingOrder is partially filled
          fill.qty = remainingQty;
          asks.availableQty -= remainingQty;

          filledQtyForCurrentOrder += remainingQty;
          totalPriceForCurrentOrder += bestNextPrice * remainingQty;
          currentOrder.status = "filled";

          restingOpenOrder.filledQty += remainingQty;

          userRestingOrder.status = "partially_filled";

          remainingQty = 0;
          shouldBreak = true;
        } else if (availableQty === remainingQty) {
          // the current order can be filled - restingOrder is filled
          fill.qty = remainingQty;
          asks.availableQty -= remainingQty;

          filledQtyForCurrentOrder += remainingQty;
          totalPriceForCurrentOrder += bestNextPrice * remainingQty;
          currentOrder.status = "filled";

          restingOpenOrder.filledQty += remainingQty;

          userRestingOrder.status = "filled";

          // as the resting open order is filled, splice it out
          asks.openOrders.splice(restingOpenOrderIndex, 1);
          if (asks.availableQty <= 0) {
            delete orderbook.asks[`${bestNextPrice}`];
          }

          remainingQty = 0;
          shouldBreak = true;
        } else {
          // availableQty < remainingQty
          // the current order can be partially filled - restingOrder is filled
          remainingQty -= availableQty;
          fill.qty = availableQty;
          asks.availableQty -= availableQty;

          filledQtyForCurrentOrder += availableQty;
          totalPriceForCurrentOrder += bestNextPrice * availableQty;
          currentOrder.status = "partially_filled";

          restingOpenOrder.filledQty += availableQty;

          userRestingOrder.status = "filled";

          asks.openOrders.splice(restingOpenOrderIndex, 1);
          if (asks.availableQty <= 0) {
            delete orderbook.asks[`${bestNextPrice}`];
          }
        }

        // create positions for the user whose open order got matched
        const relativeMargin = calculateRelativeMargin(
          userRestingOrder.margin,
          userRestingOrder.qty,
          fill.qty,
        );
        createPosition(userOfRestingOpenOrder, {
          market: userRestingOrder.market,
          type: userRestingOrder.type,
          qty: fill.qty,
          margin: relativeMargin,
          averagePrice: bestNextPrice,
        });

        if (shouldBreak) break;

        firstOrderData = getFirstCreatedOrder(asks.openOrders);
      }

      bestNextPrice = getNextBestAskPrice(orderbook.asks, bestNextPrice);
    }

    if (filledQtyForCurrentOrder > 0) {
      // create position for the current order user as they've got some / all matched
      const averagePriceForFilledQtyOfCurrentOrder =
        totalPriceForCurrentOrder / filledQtyForCurrentOrder;
      const relativeMargin = calculateRelativeMargin(
        currentOrder.margin,
        currentOrder.qty,
        filledQtyForCurrentOrder,
      );
      createPosition(userForCurrentOrder, {
        market: currentOrder.market,
        type: currentOrder.type,
        qty: filledQtyForCurrentOrder,
        margin: relativeMargin,
        averagePrice: averagePriceForFilledQtyOfCurrentOrder,
      });
    }

    if (remainingQty > 0) {
      // add an open order for this user for the currentOrder.price in the bids
      const newOpenOrder: TOpenOrder = {
        userId: userForCurrentOrder.userId,
        qty: currentOrder.qty,
        filledQty: filledQtyForCurrentOrder,
        orderId: currentOrder.orderId,
        createdAt: new Date(),
      };

      const bids = orderbook.bids[`${currentOrder.price}`];
      const additionalAvailableQty =
        currentOrder.qty - filledQtyForCurrentOrder;
      if (!bids) {
        orderbook.bids[`${currentOrder.price}`] = {
          availableQty: additionalAvailableQty,
          openOrders: [newOpenOrder],
        };
      } else {
        bids.availableQty += additionalAvailableQty;
        bids.openOrders.push(newOpenOrder);
      }
    }
  };

  // td:: ask if passing user ids around so that fills can be created is okay or should i be getting the open orders only from the matcher (and probably order indexes also to splice later) and do the updates outside
  const matchOrder = (order: TOrder, orderbook: TOrderbook, user: TUser) => {
    if (order.orderType === "limit") {
      if (order.type === "LONG") {
        matchLimitLongOrder(order, orderbook, user);
      } else if (order.type === "SHORT") {
        // td:: start here
        // matchLimitShortOrder(order, orderbook, user);
      }
    }
  };

  const placeOrder = (userId: number, payload: TCreateOrderSchema) => {
    const { price, qty, equity, type, market, orderType } = payload;

    // changing equity to margin
    const margin = equity;

    const orderbook = store.orderbooks[market];
    if (!orderbook) {
      throw new InvalidRequestError(`Unsupported market symbol ${market}`);
    }

    const user = getUserById(userId)!;
    if (user.collateral.available < equity) {
      throw new InvalidRequestError(`User does not have available margin`);
    }

    // current price would be valid price for limit, else for market order get the next best price,
    // depending on wheather it is a LONG or a SHORT
    let entryPrice =
      orderType === "limit"
        ? price
        : type === "LONG"
          ? getNextBestAskPrice(orderbook.asks)
          : getNextBestBidPrice(orderbook.bids);
    if (!entryPrice) {
      throw new InvalidRequestError(`There are no matches available`);
    }
    // verify if the margin given is within allowed range for the market
    const leverage = (entryPrice * qty) / margin;
    if (orderbook.allowedLeverage < leverage) {
      throw new InvalidRequestError(`Leverage not supported`);
    }

    const order = createOrder({
      market,
      type,
      qty,
      margin,
      price: entryPrice,
      orderType,
    });
    user.orders.push(order);

    // td:: order matching logic
    matchOrder(order, orderbook, user);

    console.dir(store.users, { depth: 5 });

    let remainingQty = qty;

    /**
     * steps
     * check user bal, throw if less
     * order matching (similar to spot)
     * Settlement would be different to spot, on order being matched,
     *  fill is generated
     *  respective positions are opened - long and short both
     *  balance are locked to the tune of the margin needed to support the levarage the user selected for their resp positions
     *  order record is created and pushed
     *
     * consider margin reqs - isolated and cross
     * order matching should trigger update on lastTradedPrice on the orderbook for that asset
     *
     */
  };
  return { registerUser, loginUser, onramp, placeOrder };
}

export type TEngine = ReturnType<typeof createEngine>;
