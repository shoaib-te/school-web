import type { RequestHandler } from "express";
import http from "node:http";
import https from "node:https";
import { HttpError } from "../utils/httpError.js";

export function createServiceProxy(serviceName: string, urlEnvironmentVariable: string): RequestHandler {
  return (req, res, next) => {
    const serviceUrl = process.env[urlEnvironmentVariable];
    if (!serviceUrl) {
      next(new HttpError(503, `${serviceName} service is not configured`));
      return;
    }

    let upstreamUrl: URL;
    try {
      upstreamUrl = new URL(req.originalUrl, serviceUrl);
    } catch {
      next(new HttpError(503, `${serviceName} service URL is invalid`));
      return;
    }

    if (upstreamUrl.protocol !== "http:" && upstreamUrl.protocol !== "https:") {
      next(new HttpError(503, `${serviceName} service URL must use HTTP or HTTPS`));
      return;
    }

    const headers = { ...req.headers, host: upstreamUrl.host };
    const transport = upstreamUrl.protocol === "https:" ? https : http;
    const upstreamRequest = transport.request(
      upstreamUrl,
      { method: req.method, headers },
      (upstreamResponse) => {
        res.writeHead(upstreamResponse.statusCode ?? 502, upstreamResponse.headers);
        upstreamResponse.pipe(res);
      },
    );

    upstreamRequest.on("error", (error: Error) => {
      if (res.headersSent) {
        res.destroy(error);
        return;
      }
      next(new HttpError(503, `${serviceName} service is unavailable`, error.message));
    });

    req.pipe(upstreamRequest);
  };
}
