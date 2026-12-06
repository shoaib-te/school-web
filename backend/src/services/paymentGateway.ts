import { createClient, type PkPayClient } from "pk-pay";
import { HttpError } from "../utils/httpError.js";

export type PakistaniPaymentProvider = "easypaisa";

export function createPaymentGateway(): PkPayClient {
  const environment = process.env.PK_PAY_ENVIRONMENT || "sandbox";
  if (environment !== "sandbox" && environment !== "production") {
    throw new HttpError(500, "PK_PAY_ENVIRONMENT must be sandbox or production");
  }

  const storeId = process.env.EASYPAISA_STORE_ID;
  const username = process.env.EASYPAISA_USERNAME;
  const password = process.env.EASYPAISA_PASSWORD;
  const hashKey = process.env.EASYPAISA_HASH_KEY;
  if (!storeId || !username || !password || !hashKey) {
    throw new HttpError(503, "EasyPaisa is not configured. Contact the school administrator.");
  }
  return createClient({
    environment,
    easypaisa: { method: "legacy", storeId, username, password, hashKey, environment },
  });
}
