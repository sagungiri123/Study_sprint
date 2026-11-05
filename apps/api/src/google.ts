import { createHash } from "node:crypto";
import { OAuth2Client, CodeChallengeMethod } from "google-auth-library";
import type { Config } from "./config.js";
import type { GoogleProvider, OAuthFlow } from "./types.js";
export function createGoogleProvider(config: Config): GoogleProvider {
  const client = new OAuth2Client(
    config.GOOGLE_CLIENT_ID,
    config.GOOGLE_CLIENT_SECRET,
    config.GOOGLE_REDIRECT_URI,
  );
  return {
    authorizationUrl(flow: OAuthFlow) {
      return client.generateAuthUrl({
        scope: ["openid", "email", "profile"],
        access_type: "online",
        prompt: "select_account",
        state: flow.state,
        nonce: flow.nonce,
        code_challenge: createHash("sha256")
          .update(flow.verifier)
          .digest("base64url"),
        code_challenge_method: CodeChallengeMethod.S256,
      });
    },
    async verify(code, flow) {
      const { tokens } = await client.getToken({
        code,
        codeVerifier: flow.verifier,
        redirect_uri: config.GOOGLE_REDIRECT_URI,
      });
      if (!tokens.id_token) throw Error("Missing ID token");
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: config.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload() as
        (ReturnType<typeof ticket.getPayload> & { nonce?: string }) | undefined;
      if (
        !payload?.sub ||
        !payload.email ||
        payload.email_verified !== true ||
        payload.nonce !== flow.nonce
      )
        throw Error("Invalid Google identity");
      return {
        sub: payload.sub,
        email: payload.email.toLowerCase(),
        emailVerified: true,
        name: (payload.name || payload.email.split("@")[0]).slice(0, 100),
      };
    },
  };
}
