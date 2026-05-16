type PositionType = "LONG" | "SHORT";
type OrderType = "market" | "limit";
type OrderStatus = "open" | "partially_filled" | "filled" | "cancelled";

type Position = {
  market: string;
  type: PositionType;
  qty: number;
  margin: number;
  liquidationPrice: number;
  pnL?: number;
  averagePrice: number;
};

type Collateral = {
  availabe: number;
  locked: number;
};

type Order = {
  orderId: number;
  market: string;
  type: PositionType;
  qty: number;
  margin: number;
  orderType: OrderType;
  price: number;
  status: OrderStatus;
};
export type User = {
  userId: number;
  username: string;
  password: string;
  collateral: Collateral;
  positions: Position[];
  orders: Order[];
};
const users: User[] = [
  {
    userId: 1,
    username: "harkirat",
    password: "123123",
    collateral: {
      availabe: 2000,
      locked: 1000,
    },
    positions: [
      {
        market: "SOL",
        type: "LONG",
        qty: 10,
        margin: 500,
        liquidationPrice: 80,
        averagePrice: 90,
      },
      {
        market: "ETH",
        type: "SHORT",
        qty: 1,
        margin: 500,
        liquidationPrice: 2000,
        averagePrice: 1900,
      },
    ],
    orders: [
      {
        orderId: 1,
        market: "SOL",
        type: "LONG",
        qty: 10,
        margin: 500,
        orderType: "limit",
        price: 90,
        status: "filled",
      },
      {
        orderId: 2,
        market: "ETH",
        type: "SHORT",
        qty: 10,
        margin: 500,
        orderType: "limit",
        price: 1900,
        status: "filled",
      },
      {
        orderId: 3,
        market: "BTC",
        type: "LONG",
        qty: 10,
        margin: 500,
        orderType: "limit",
        price: 1900,
        status: "cancelled",
      },
    ],
  },
  {
    userId: 2,
    username: "raman",
    password: "123123",
    collateral: {
      availabe: 2000,
      locked: 2000,
    },
    positions: [
      {
        market: "SOL",
        type: "SHORT",
        qty: 10,
        margin: 1000,
        liquidationPrice: 80,
        pnL: 200,
        averagePrice: 90,
      },
      {
        market: "ETH",
        type: "LONG",
        qty: 1,
        margin: 1000,
        liquidationPrice: 2000,
        pnL: -100,
        averagePrice: 1900,
      },
    ],
    orders: [
      {
        orderId: 10,
        market: "SOL",
        type: "SHORT",
        qty: 10,
        margin: 500,
        orderType: "market",
        price: 90,
        status: "filled",
      },
      {
        orderId: 11,
        market: "ETH",
        type: "LONG",
        qty: 10,
        margin: 500,
        orderType: "market",
        price: 1900,
        status: "filled",
      },
      {
        orderId: 12,
        market: "ZEC",
        type: "LONG",
        qty: 10,
        margin: 500,
        orderType: "limit",
        price: 1900,
        status: "open",
      },
    ],
  },
];

type OpenOrder = {
  userId: number;
  qty: number;
  filledQty: number;
  orderId: number;
  createdAt: Date;
};
type Bid = {
  availableQty: number;
  openOrders: OpenOrder[];
};
type Orderbook = {
  bids: Record<string, Bid>;
  asks: Record<string, Bid>;
  lastTradedPrice: number;
  indexPrice: number;
};
type Orderbooks = Record<string, Orderbook>;

type Fill = {
  maker: number;
  taker: number;
  market: string;
  qty: number;
  price: number;
  long: number;
  short: number;
};
const fills: Fill[] = [
  {
    maker: 1,
    taker: 2,
    market: "SOL",
    qty: 10,
    price: 90,
    long: 1,
    short: 2,
  },
  {
    maker: 1,
    taker: 2,
    market: "ETH",
    qty: 1,
    price: 1900,
    long: 2,
    short: 1,
  },
];

export type Store = {
  orderbooks: Orderbooks;
  users: User[];
  fills: Fill[];
  totalSystemDeposits: number;
  lastUserId: number;
};

export function createExchangeStore(): Store {
  const orderbooks: Orderbooks = {
    SOL: { bids: {}, asks: {}, lastTradedPrice: 90, indexPrice: 90.01 },
    ETH: { bids: {}, asks: {}, lastTradedPrice: 1900, indexPrice: 1899.9 },
  };
  const users: User[] = [];
  return {
    orderbooks,
    users: [],
    fills: [],
    totalSystemDeposits: 0,
    lastUserId: 0,
  };
}
