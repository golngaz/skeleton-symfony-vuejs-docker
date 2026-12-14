import { base64ToBytes, bytesToBase64Url, utf8Decode, utf8Encode } from "./encoding.js";

const HMAC_ALGS = { HS256: "SHA-256", HS384: "SHA-384", HS512: "SHA-512" };

function decodePart(part, name) {
    try {
        return JSON.parse(utf8Decode(base64ToBytes(part)));
    } catch {
        throw new Error(`${name} illisible : ce n'est pas du JSON encodé en Base64URL.`);
    }
}

/** Découpe et décode un JWT (sans vérifier la signature). */
export function decodeJwt(token) {
    const parts = token.trim().replace(/^Bearer\s+/i, "").split(".");
    if (parts.length !== 3) {
        throw new Error(`Un JWT contient 3 parties séparées par des points (ici : ${parts.length}).`);
    }
    return {
        header: decodePart(parts[0], "Header"),
        payload: decodePart(parts[1], "Payload"),
        signature: parts[2],
        signingInput: `${parts[0]}.${parts[1]}`,
    };
}

export const canVerify = (alg) => alg in HMAC_ALGS;

/** Vérifie une signature HS256/384/512 avec le secret donné. */
export async function verifyHmac(decoded, secret) {
    const hash = HMAC_ALGS[decoded.header.alg];
    const key = await crypto.subtle.importKey("raw", utf8Encode(secret), { name: "HMAC", hash }, false, ["sign"]);
    const signature = await crypto.subtle.sign("HMAC", key, utf8Encode(decoded.signingInput));
    return bytesToBase64Url(signature) === decoded.signature;
}

/** Statut temporel du token à l'instant `now` (en secondes). */
export function tokenStatus(payload, now) {
    if (typeof payload.nbf === "number" && now < payload.nbf) return "not-yet";
    if (typeof payload.exp === "number" && now >= payload.exp) return "expired";
    return "valid";
}
