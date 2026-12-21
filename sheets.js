import { createSign } from "node:crypto";
import { COLUMNS, toRow, fromRow } from "./report.js";
export const DEFAULT_SPREADSHEET =
  "1gAOPLuUMiMn3aHblFgAaVR7n_XbHwjc8xc4W7krkuWI";
const TAB = "Agent Capy Events";
const range = (name) => encodeURIComponent("'" + TAB + "'!" + name);
const scope = "https://www.googleapis.com/auth/spreadsheets";
const tokenUrl = "https://oauth2.googleapis.com/token";
const base64 = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
export function createSheetsStore(env = process.env, request = fetch) {
  const credentials = JSON.parse(env.GOOGLE_SHEETS_CREDENTIALS);
  if (!credentials.client_email || !credentials.private_key)
    throw Error("Invalid Google service account credentials");
  const id = env.GOOGLE_SHEETS_SPREADSHEET_ID || DEFAULT_SPREADSHEET;
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw Error("Invalid spreadsheet ID");
  const base = "https://sheets.googleapis.com/v4/spreadsheets/" + id;
  let access,
    expires = 0,
    pendingToken,
    pendingInit,
    initialized = false;
  async function token() {
    if (access && Date.now() < expires) return access;
    if (pendingToken) return pendingToken;
    pendingToken = (async () => {
      const now = Math.floor(Date.now() / 1000);
      const claim =
        base64({ alg: "RS256", typ: "JWT" }) +
        "." +
        base64({
          iss: credentials.client_email,
          scope,
          aud: tokenUrl,
          iat: now,
          exp: now + 3600,
        });
      const sig = createSign("RSA-SHA256")
        .update(claim)
        .sign(credentials.private_key.replace(/\\n/g, "\n"), "base64url");
      const response = await request(tokenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
          assertion: claim + "." + sig,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw Error("Google OAuth " + response.status);
      const data = await response.json();
      if (!data.access_token)
        throw Error("Google OAuth returned no access token");
      access = data.access_token;
      expires =
        Date.now() + Math.max(0, Number(data.expires_in || 3600) - 60) * 1000;
      return access;
    })().finally(() => {
      pendingToken = null;
    });
    return pendingToken;
  }
  async function api(path, method = "GET", body, retry = true) {
    const response = await request(base + path, {
      method,
      headers: {
        Authorization: "Bearer " + (await token()),
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 401 && retry) {
      access = null;
      return api(path, method, body, false);
    }
    if (!response.ok) {
      const err = Error("Google Sheets " + response.status);
      err.status = response.status;
      throw err;
    }
    return response.json();
  }
  async function init() {
    if (initialized) return;
    if (pendingInit) return pendingInit;
    pendingInit = (async () => {
      const getTabs = () => api("?fields=sheets.properties.title");
      let tabs = await getTabs();
      const exists = (data) =>
        data.sheets?.some((s) => s.properties?.title === TAB);
      if (!exists(tabs)) {
        try {
          await api(":batchUpdate", "POST", {
            requests: [
              {
                addSheet: {
                  properties: {
                    title: TAB,
                    gridProperties: {
                      frozenRowCount: 1,
                      columnCount: COLUMNS.length,
                    },
                  },
                },
              },
            ],
          });
        } catch (e) {
          if (e.status !== 400 || !exists(await getTabs())) throw e;
        }
      }
      const header = (await api("/values/" + range("A1:L1"))).values?.[0] || [];
      if (!header.length)
        await api(
          "/values/" + range("A1:L1") + "?valueInputOption=RAW",
          "PUT",
          { values: [COLUMNS] },
        );
      else if (
        header.length !== COLUMNS.length ||
        header.some((v, i) => v !== COLUMNS[i])
      )
        throw Error("Analytics tab has unexpected columns");
      initialized = true;
    })().finally(() => {
      pendingInit = null;
    });
    return pendingInit;
  }
  return {
    async append(items) {
      await init();
      await api(
        "/values/" +
          range("A:L") +
          ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",
        "POST",
        { values: items.map(toRow) },
      );
    },
    async read() {
      await init();
      const result = await api(
        "/values/" + range("A2:L") + "?valueRenderOption=UNFORMATTED_VALUE",
      );
      return (result.values || []).map(fromRow);
    },
  };
}
