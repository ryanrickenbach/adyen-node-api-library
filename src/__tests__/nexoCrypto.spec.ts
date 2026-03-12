import NexoCrypto from "../security/nexoCrypto";
import InvalidSecurityKeyException from "../security/exception/invalidSecurityKeyException";
import { SecurityKey, SaleToPOISecuredMessage } from "../typings/terminal/models";

describe("NexoCrypto", () => {
    describe("validateSecurityKey", () => {
        const validSecurityKey: SecurityKey = {
            Passphrase: "testPassphrase",
            KeyIdentifier: "testKeyId",
            KeyVersion: 1,
            AdyenCryptoVersion: 1,
        };

        // Dummy secured message - content doesn't matter since validateSecurityKey runs first
        const dummySecuredMessage = {
            MessageHeader: { ProtocolVersion: "3.0", MessageClass: "Service", MessageCategory: "Payment", MessageType: "Request", SaleID: "sale", ServiceID: "svc", POIID: "poi" },
            NexoBlob: "dGVzdA==",
            SecurityTrailer: { AdyenCryptoVersion: 1, Hmac: "dGVzdA==", KeyIdentifier: "testKeyId", KeyVersion: 1, Nonce: "dGVzdA==" },
        } as unknown as SaleToPOISecuredMessage;

        it("should throw InvalidSecurityKeyException when KeyVersion is NaN", () => {
            const invalidKey: SecurityKey = {
                ...validSecurityKey,
                KeyVersion: NaN,
            };

            const nexoCrypto = new NexoCrypto();
            expect(() => nexoCrypto.decrypt(dummySecuredMessage, invalidKey)).toThrow(InvalidSecurityKeyException);
        });

        it("should throw InvalidSecurityKeyException when AdyenCryptoVersion is NaN", () => {
            const invalidKey: SecurityKey = {
                ...validSecurityKey,
                AdyenCryptoVersion: NaN,
            };

            const nexoCrypto = new NexoCrypto();
            expect(() => nexoCrypto.decrypt(dummySecuredMessage, invalidKey)).toThrow(InvalidSecurityKeyException);
        });

        it("should throw InvalidSecurityKeyException when Passphrase is empty", () => {
            const invalidKey: SecurityKey = {
                ...validSecurityKey,
                Passphrase: "",
            };

            const nexoCrypto = new NexoCrypto();
            expect(() => nexoCrypto.decrypt(dummySecuredMessage, invalidKey)).toThrow(InvalidSecurityKeyException);
        });

        it("should throw InvalidSecurityKeyException when KeyIdentifier is empty", () => {
            const invalidKey: SecurityKey = {
                ...validSecurityKey,
                KeyIdentifier: "",
            };

            const nexoCrypto = new NexoCrypto();
            expect(() => nexoCrypto.decrypt(dummySecuredMessage, invalidKey)).toThrow(InvalidSecurityKeyException);
        });
    });
});
