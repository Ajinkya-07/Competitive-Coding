import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env";

export function signAccessToken(userId: string) {
    const options: SignOptions = { expiresIn: env.JWT_EXPIRES_IN as any };
    return jwt.sign({ sub: userId }, env.JWT_SECRET, options);
}

export function verifyAccessToken(token: string): { sub: string } {
    return jwt.verify(token, env.JWT_SECRET) as { sub: string };
}
