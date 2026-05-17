import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { validate } from "./middlewares/validate";
import z from "zod";
import * as bcrypt from "bcrypt";
import { createExchangeStore, type TUser } from "./store";
import { requireAuth } from "./middlewares/requireAuth";
import { createToken } from "./utils/auth";
import { createEngine } from "./services/exchange-engine";
import { createControllers } from "./controllers";
import { createRoutes } from "./routes";
import { AppError } from "./errors/app-error";

const app = express();
app.use(express.json());

const store = createExchangeStore();
const engine = createEngine(store);
const controllers = createControllers(engine);
const routes = createRoutes(controllers);

app.use(routes.auth.authRouter);

// const OnrampSchema = z.object({
//   amount: z.coerce.number().min(1),
// });
// type TOnrampSchema = z.infer<typeof OnrampSchema>;
// app.post(
//   "/onramp",
//   requireAuth,
//   validate("body", OnrampSchema),
//   (req: Request, res: Response) => {
//     const userId = req.userId as number;
//     const user = getUserById(userId);
//     if (!user) {
//       return res.status(404).json({ message: "User not found" });
//     }

//     const { amount } = req.body as TOnrampSchema;
//     user.collateral.availabe += amount;

//     return res.status(200).json({
//       userId,
//       amount: user.collateral.availabe,
//     });
//   },
// );

const CreateOrderSchema = z.object({
  price: z.coerce.number().positive(),
  qty: z.coerce.number().positive(),
  equity: z.coerce.number().positive(),
  type: z.enum(["LONG", "SHORT"]),
  market: z.string().trim().min(1),
});
type TCreateOrderSchema = z.infer<typeof CreateOrderSchema>;
app.post(
  "/order",
  requireAuth,
  validate("body", CreateOrderSchema),
  (req: Request, res: Response) => {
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
  },
);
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

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError && err.isOperational) {
    return res.status(err.statusCode).json({
      code: err.errorCode,
      message: err.message,
    });
  }
  console.error(err);
  return res.status(500).json({
    code: "INTERNAL_SERVER_ERROR",
    message:
      err instanceof Error ? err.message : "Something went wrong on our end.",
  });
});

export default app;
export { app };
