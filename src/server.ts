import express, { type Request, type Response } from "express";
import { validate } from "./middlewares/validate";
import z from "zod";
import * as bcrypt from "bcrypt";
import { createExchangeStore, type User } from "./store";
import { requireAuth } from "./middlewares/requireAuth";
import { createToken } from "./utils/auth";

const app = express();
app.use(express.json());

const store = createExchangeStore();

const UserSchema = z.object({
  username: z.string(),
  password: z.string(),
});
type UserSchema = z.infer<typeof UserSchema>;
app.post(
  "/signup",
  validate("body", UserSchema),
  async (req: Request, res: Response) => {
    const { username, password } = req.body as UserSchema;

    // check if username exists, throw
    const alreadyHasUser = store.users.find(
      (user) => user.username === username,
    );
    if (alreadyHasUser) {
      return res.status(409).json({ message: "Username already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = ++store.lastUserId;
    const newUser: User = {
      userId,
      username,
      password: hashedPassword,
      collateral: {
        // seed some
        availabe: 100,
        locked: 0,
      },
      orders: [],
      positions: [],
    };
    store.users.push(newUser);

    return res.status(200).json({
      token: createToken({
        userId,
        username,
      }),
      userId,
      username,
    });
  },
);
app.post(
  "/signin",
  validate("body", UserSchema),
  async (req: Request, res: Response) => {
    const { username, password } = req.body as UserSchema;

    // check if username exists, throw
    const user = store.users.find((user) => user.username === username);
    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    return res.status(200).json({
      token: createToken({
        userId: user.userId,
        username: user.username,
      }),
      userId: user.userId,
      username: user.username,
    });
  },
);
app.post("/onramp", requireAuth, (req, res) => {
  // req.body = transactionId, userId, assetType (USDT, BTC, SOL etc), amount
  // it is gonna be just add to the user's balance
  res.status(200).json({
    message: "Reached",
  });
});
app.post("/offramp", (req, res) => {
  // maybe - do it at the end
  // req.body = transactionId, userId, assetType (USDT, BTC, SOL etc), amount
  // it is gonna be just substract from the user's balance
});
app.post("/order", (req, res) => {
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
});
app.delete("/order", (req, res) => {
  // is it for cancelling bids / asks in the orderbook or cancelling / closing open position or both
  // from the datastructure it feels that cancelling the order adjusts the positions
  // delete / cancel the order
  // adjust locked balances
});
app.get("/equity/available", (req, res) => {
  // get user balances across assets
});
app.get("/positions/open/:marketId", (req, res) => {
  // get open positions for user for a specific market / asset
});
app.get("/positions/closed/:marketId", (req, res) => {
  // get closed positions for user for a specific market / asset
});
app.get("/orders/open/:marketId", (req, res) => {
  // get all open orders for user for a specific market / asset
});
app.get("/orders/:marketId", (req, res) => {
  // get all orders for user for a specific market / asset
});
app.get("/fills", (req, res) => {
  // get user fills
});

async function liqudationChecks(asset: string, price: number) {
  // this'd run on ticker update from a spot central exchange
}

async function onPriceUpdateFromBinance(asset: string, price: number) {
  liqudationChecks(asset, price);
}

// can the cex v2 project be used to get the spot price for the asset instead of binance,
// so that when an order matching happens there, the lastTradedPrice changes, that triggers
// the onPriceUpdateFrom... function via websocket

export default app;
export { app };
