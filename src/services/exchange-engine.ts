import {
  ConflictError,
  InvalidRequestError,
  NotFoundError,
  UnauthorizedError,
} from "../errors/custom-errors";
import type { TStore, TUser } from "../store";
import * as bcrypt from "bcrypt";
import { createToken } from "../utils/auth";

export function createEngine(store: TStore) {
  const getNextUserId = () => {
    return ++store.lastUserId;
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
  return { registerUser, loginUser, onramp };
}

export type TEngine = ReturnType<typeof createEngine>;
