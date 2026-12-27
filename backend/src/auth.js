import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
export function fail(status, message) {
  throw Object.assign(Error(message), { status });
}
export function auth(app, db, secret) {
  if (!secret || secret.length < 32)
    throw Error("JWT_SECRET must contain at least 32 characters");
  const schema = z.object({
    email: z.string().trim().email().max(255).toLowerCase(),
    password: z
      .string()
      .min(8)
      .refine((p) => Buffer.byteLength(p) <= 72),
  });
  const limit = rateLimit({
    windowMs: 60000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });
  for (const action of ["signup", "login"])
    app.post("/api/auth/" + action, limit, async (req, res) => {
      const signup = action === "signup";
      const body = (
        signup
          ? schema.extend({ name: z.string().trim().min(1).max(60) })
          : schema
      ).parse(req.body);
      let user;
      if (signup) {
        [user] = await db.query(
          "insert into users(name,email,hash) values($1,$2,$3) on conflict do nothing returning id,name,email,role",
          [body.name, body.email, await bcrypt.hash(body.password, 10)],
        );
        if (!user) fail(409, "Email already registered");
      } else {
        [user] = await db.query("select * from users where email=$1", [
          body.email,
        ]);
        if (!user || !(await bcrypt.compare(body.password, user.hash)))
          fail(401, "Invalid email or password");
      }
      const { id, name, email, role } = user;
      res
        .status(signup ? 201 : 200)
        .json({
          token: jwt.sign({ sub: id }, secret, { expiresIn: "1d" }),
          user: { id, name, email, role },
        });
    });
  return async (req, res, next) => {
    let id;
    try {
      id = jwt.verify(
        req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1],
        secret,
        { algorithms: ["HS256"] },
      ).sub;
    } catch {
      fail(401, "Please sign in");
    }
    [req.user] = await db.query("select id,name,role from users where id=$1", [
      id,
    ]);
    if (!req.user) fail(401, "Please sign in");
    next();
  };
}
