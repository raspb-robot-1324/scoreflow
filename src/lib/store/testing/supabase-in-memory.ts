import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "crypto";
import { readFileSync } from "fs";
import path from "path";
import { createSupabaseStore } from "../supabase";
import type { Store } from "../types";

const LIVE_SCHEMA = path.join(__dirname, "live-schema.sql");
/** In the order they run on the live database. */
export const MIGRATIONS = [
  "20261226000000_event_hardening.sql",
  "20261227000000_entrepreneurship_prize.sql",
  "20270102000000_teams_and_themes.sql",
].map((name) => path.join(process.cwd(), "supabase/migrations", name));

const readSql = (file: string) => readFileSync(file, "utf8");

/** A real Postgres, in this process, shaped like the live database. */
export async function createDatabase({ migrations = MIGRATIONS.length } = {}) {
  const db = new PGlite();
  await db.exec("set timezone to 'UTC';");
  await db.exec(readSql(LIVE_SCHEMA));
  for (const file of MIGRATIONS.slice(0, migrations)) await db.exec(readSql(file));
  return db;
}

const json = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const ident = (name: string) => `"${name.replace(/"/g, '""')}"`;

/** The slice of the Supabase API that the store uses, answered by `db`. */
function createFetch(db: PGlite, files: Set<string>): typeof fetch {
  const accounts = new Map<
    string,
    { id: string; email: string; password: string }
  >();

  async function rest(
    url: URL,
    method: string,
    headers: Headers,
    body: string,
  ) {
    const table = url.pathname.split("/").pop()!;
    const target = `public.${ident(table)}`;
    const values: unknown[] = [];
    const bind = (value: unknown) => `$${values.push(value)}`;
    const where: string[] = [];
    let tail = "";

    for (const [key, raw] of url.searchParams) {
      if (["select", "on_conflict", "columns"].includes(key)) continue;
      if (key === "order") {
        const keys = raw.split(",").map((part) => {
          const [column, direction = "asc"] = part.split(".");
          return `t.${ident(column)} ${direction === "desc" ? "desc" : "asc"}`;
        });
        tail = ` order by ${keys.join(", ")}${tail}`;
      } else if (key === "limit" || key === "offset") {
        tail += ` ${key} ${Number(raw)}`;
      } else if (raw.startsWith("eq.")) {
        where.push(`t.${ident(key)} = ${bind(raw.slice(3))}`);
      } else if (raw.startsWith("neq.")) {
        where.push(`t.${ident(key)} <> ${bind(raw.slice(4))}`);
      } else if (raw === "is.null") {
        where.push(`t.${ident(key)} is null`);
      } else if (raw.startsWith("in.(")) {
        const list = raw
          .slice(4, -1)
          .split(",")
          .map((v) => v.replace(/^"|"$/g, ""));
        where.push(`t.${ident(key)}::text = any (${bind(list)})`);
      } else {
        throw new Error(`Unsupported filter ${key}=${raw}`);
      }
    }
    const filter = where.length ? ` where ${where.join(" and ")}` : "";
    const prefer = headers.get("prefer") ?? "";

    let sql: string;
    if (method === "GET") {
      sql = `select t.* from ${target} t${filter}${tail}`;
    } else if (method === "DELETE") {
      sql = `delete from ${target} t${filter} returning t.*`;
    } else {
      const parsed = JSON.parse(body) as
        Record<string, unknown> | Record<string, unknown>[];
      const rows = Array.isArray(parsed) ? parsed : [parsed];
      const names = Object.keys(rows[0]);
      const columns = names.map(ident);
      const source = `json_populate_recordset(null::${target}, ${bind(JSON.stringify(rows))}::json) s`;
      if (method === "PATCH") {
        const sets = columns.map((c) => `${c} = s.${c}`).join(", ");
        sql = `update ${target} t set ${sets} from ${source}${filter} returning t.*`;
      } else {
        const conflict = url.searchParams.get("on_conflict") ?? "id";
        const uniqueKey = conflict.split(",").map(ident).join(", ");
        const resolution = prefer.includes("merge-duplicates")
          ? ` on conflict (${uniqueKey}) do update set ${columns.map((c) => `${c} = excluded.${c}`).join(", ")}`
          : prefer.includes("ignore-duplicates")
            ? ` on conflict (${uniqueKey}) do nothing`
            : "";
        sql = `insert into ${target} as t (${columns.join(", ")}) select ${columns
          .map((c) => `s.${c}`)
          .join(", ")} from ${source}${resolution} returning t.*`;
      }
    }

    let rows: unknown[];
    try {
      const sent = body ? Object.keys([JSON.parse(body)].flat()[0]) : [];
      const known = await db.query<{ column_name: string }>(
        "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1",
        [table],
      );
      const missing = sent.find(
        (n) => !known.rows.some((r) => r.column_name === n),
      );
      if (missing) {
        return json(
          {
            code: "PGRST204",
            message: `Could not find the '${missing}' column of '${table}' in the schema cache`,
          },
          400,
        );
      }
      const result = await db.query<{ row: unknown }>(
        `with r as (${sql}) select row_to_json(r) as row from r`,
        values,
      );
      rows = result.rows.map((r) => r.row);
    } catch (error) {
      const { code, message } = error as { code: string; message: string };
      return json({ code, message, details: null, hint: null }, 400);
    }

    if (headers.get("accept")?.includes("vnd.pgrst.object")) {
      if (rows.length !== 1) {
        return json(
          {
            code: "PGRST116",
            message: "Not a single row",
            details: `The result contains ${rows.length} rows`,
          },
          406,
        );
      }
      return json(rows[0]);
    }
    if (method !== "GET" && !prefer.includes("return=representation")) {
      return new Response(null, { status: 204 });
    }
    return json(rows);
  }

  async function auth(url: URL, method: string, body: string) {
    const input = body
      ? (JSON.parse(body) as {
          email: string;
          password: string;
          user_metadata?: { name?: string };
        })
      : null;
    if (url.pathname.endsWith("/token")) {
      const account = accounts.get(input!.email);
      if (!account || account.password !== input!.password) {
        return json(
          {
            code: 400,
            error_code: "invalid_credentials",
            msg: "Invalid login credentials",
          },
          400,
        );
      }
      const part = (value: object) =>
        Buffer.from(JSON.stringify(value)).toString("base64url");
      const expires = Math.floor(Date.now() / 1000) + 3600;
      return json({
        access_token: `${part({ alg: "HS256" })}.${part({ sub: account.id, exp: expires })}.x`,
        refresh_token: "r",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: expires,
        user: { id: account.id, email: account.email },
      });
    }
    const id = url.pathname.split("/").pop()!;
    if (method === "POST") {
      if (accounts.has(input!.email)) {
        return json(
          { code: 422, error_code: "email_exists", msg: "Already registered" },
          422,
        );
      }
      const account = {
        id: randomUUID(),
        email: input!.email,
        password: input!.password,
      };
      const name = input!.user_metadata?.name;
      await db.query(
        "insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)",
        [account.id, account.email, JSON.stringify({ name })],
      );
      accounts.set(account.email, account);
      return json({ id: account.id, email: account.email });
    }
    const account = [...accounts.values()].find((a) => a.id === id);
    if (!account)
      return json(
        { code: 404, error_code: "user_not_found", msg: "Not found" },
        404,
      );
    if (method === "DELETE") {
      accounts.delete(account.email);
      await db.query("delete from auth.users where id = $1", [id]);
    } else account.password = input!.password;
    return json({ id: account.id, email: account.email });
  }

  return async (input, init) => {
    const request = new Request(input as RequestInfo, init);
    const url = new URL(request.url);
    const body = await request.text();
    if (url.pathname.startsWith("/rest/v1/")) {
      return rest(url, request.method, request.headers, body);
    }
    if (url.pathname.startsWith("/auth/v1/"))
      return auth(url, request.method, body);
    if (url.pathname.startsWith("/storage/v1/object/")) {
      const key = url.pathname.replace("/storage/v1/object/", "");
      if (key.startsWith("list/")) {
        const folder = `${key.replace("list/", "")}/${JSON.parse(body).prefix}/`;
        const inside = [...files].filter((file) => file.startsWith(folder));
        return json(inside.map((file) => ({ name: file.replace(folder, "") })));
      }
      if (request.method === "DELETE") {
        const { prefixes } = JSON.parse(body) as { prefixes: string[] };
        for (const file of prefixes) files.delete(`${key}/${file}`);
        return json(prefixes.map((name) => ({ name })));
      }
      files.add(key);
      return json({ Id: randomUUID(), Key: key });
    }
    throw new Error(`Unexpected request ${request.method} ${url}`);
  };
}

export async function createInMemorySupabase(options: {
  migrations?: number;
} = {}): Promise<{ store: Store; db: PGlite; files: Set<string> }> {
  const db = await createDatabase(options);
  const files = new Set<string>();
  const store = createSupabaseStore(
    { url: "http://supabase.test", serviceRoleKey: "service-role" },
    { fetch: createFetch(db, files), pageSize: 50 },
  );
  return { store, db, files };
}
