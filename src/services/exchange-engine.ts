import {
  ConflictError,
  InvalidRequestError,
  NotFoundError,
  UnauthorizedError,
} from "../errors/custom-errors";
import type {
  TOrder,
  TOrderType,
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

  const createOrder = (
    market: string,
    type: TPositionType,
    qty: number,
    margin: number,
    price: number,
    orderType: TOrderType,
  ) => {
    // { orderId: 1, market: "SOL", type: "LONG", qty: 10, margin: 500, orderType: "limit", price: 90, status: "filled" }
    const orderId = getNextOrderId();
    const order: TOrder = {
      orderId,
      market,
      type,
      qty,
      margin,
      orderType,
      price,
      status: "open",
    };

    return order;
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

    // verify if the margin given is within allowed range for the market
    const leverage = (price * qty) / margin;
    if (orderbook.allowedLeverage < leverage) {
      throw new InvalidRequestError(`Leverage not supported`);
    }

    const order = createOrder(market, type, qty, margin, price, orderType);
    user.orders.push(order);

    // td:: order matching logic

    console.dir(store.users, { depth: 5 });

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
