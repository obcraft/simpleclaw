import {
  loadAuthProfileStore,
  saveAuthProfileStore,
} from "../../agents/auth-profiles/store.js";
import { ErrorCodes, errorShape } from "../protocol/index.js";
import type { GatewayRequestHandlers } from "./types.js";

export const authSetupHandlers: GatewayRequestHandlers = {
  "auth.saveApiKey": async ({ params, respond, context }) => {
    const provider =
      typeof params?.provider === "string" ? params.provider.trim() : "";
    const apiKey =
      typeof params?.apiKey === "string" ? params.apiKey.trim() : "";

    if (!provider || !apiKey) {
      respond(
        false,
        undefined,
        errorShape(ErrorCodes.INVALID_REQUEST, "provider and apiKey are required"),
      );
      return;
    }

    const allowedProviders = new Set([
      "anthropic",
      "openai",
      "google",
      "groq",
      "deepseek",
      "openrouter",
      "mistral",
      "xai",
    ]);
    if (!allowedProviders.has(provider)) {
      respond(
        false,
        undefined,
        errorShape(
          ErrorCodes.INVALID_REQUEST,
          `unsupported provider: ${provider}`,
        ),
      );
      return;
    }

    try {
      const store = loadAuthProfileStore();
      const profileId = `${provider}:default`;
      store.profiles[profileId] = {
        type: "api_key",
        provider,
        key: apiKey,
      };
      saveAuthProfileStore(store);
      context.logGateway.info(
        `[auth-setup] saved API key for provider=${provider} profile=${profileId}`,
      );
      respond(true, { ok: true, profileId }, undefined);
    } catch (err) {
      respond(
        false,
        undefined,
        errorShape(
          ErrorCodes.INTERNAL,
          `failed to save API key: ${String(err)}`,
        ),
      );
    }
  },

  "auth.checkProviders": async ({ respond }) => {
    try {
      const store = loadAuthProfileStore();
      const providers = Object.entries(store.profiles)
        .filter(([, cred]) => cred.type === "api_key")
        .map(([id, cred]) => ({
          profileId: id,
          provider: cred.provider,
          hasKey: Boolean(
            (cred as { key?: string }).key || (cred as { keyRef?: unknown }).keyRef,
          ),
        }));
      respond(true, { providers }, undefined);
    } catch {
      respond(true, { providers: [] }, undefined);
    }
  },
};
