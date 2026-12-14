export const utf8Encode = (text) => new TextEncoder().encode(text);

export const utf8Decode = (bytes) => new TextDecoder("utf-8", { fatal: true }).decode(bytes);

export const bytesToHex = (buffer) =>
    Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

export function bytesToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}

export const bytesToBase64Url = (buffer) =>
    bytesToBase64(buffer).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** Décode du Base64 standard ou URL-safe, avec ou sans padding. */
export function base64ToBytes(value) {
    let base64 = value.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.replace(/=+$/, "").length % 4 === 1) {
        throw new Error("Base64 invalide.");
    }
    base64 = base64.replace(/=+$/, "");
    base64 += "=".repeat((4 - (base64.length % 4)) % 4);
    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}
