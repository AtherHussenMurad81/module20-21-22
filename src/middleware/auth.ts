import { NextFunction, Request, Response } from "express";
import { Role } from "../../generated/prisma/enums";
import { catchAsync } from "../utiles/catchAsync";
import { jwtUtils } from "../utiles/jwt";
import config from "../config";
import { JwtPayload } from "jsonwebtoken";
import { prisma } from "../lib/prisma";

declare global {
  namespace Express {
    interface Request {
      user?: {
        email: string;
        name: string;
        id: string;
        role: Role;
      };
    }
  }
}

export const auth = (...requireRoles: Role[]) => {
  return catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const token = req.cookies.accessToken
      ? req.cookies.accessToken
      : req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization?.split(" ")[1]
        : req.headers.authorization;
    if (!token) {
      throw new Error(
        "You are not logged in. Please log in to access this resource.",
      );
    }

    const verifiedToken = jwtUtils.verifyToken(token, config.jwt_access_secret);
    if (!verifiedToken) {
      throw new Error(
        "You are not logged in. Please log in to access this resource",
      );
    }

    const { email, name, id, role } = verifiedToken.data as JwtPayload;
    if (requireRoles.length && !requireRoles.includes(role)) {
      throw new Error(
        "Forbidden. You don't have permission to access this resource.",
      );
    }

    const user = await prisma.user.findUnique({
      where: {
        email,
        name,
        id,
        role,
      },
    });
    if (!user) {
      throw new Error("User not found. Please log in again.");
    }
    if (user.activeStatus === "BLOCK") {
      throw new Error(
        " Your account has been blocked. Please contract support",
      );
    }

    req.user = {
      email,
      name,
      id,
      role,
    };
    next();
  });
};
