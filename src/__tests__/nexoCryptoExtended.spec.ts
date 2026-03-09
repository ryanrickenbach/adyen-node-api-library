import NexoCrypto from "../security/nexoCrypto";
import InvalidSecurityKeyException from "../security/exception/invalidSecurityKeyException";
import { SecurityKey, MessageHeader, MessageCategoryType, MessageClassType, MessageType } from "../typings/terminal/models";

describe("NexoCrypto - extended coverage", () => {

    const validSecurityKey: SecurityKey = {
        AdyenCryptoVersion: 0,
        KeyIdentifier: "CryptoKeyIdentifier12345",
        KeyVersion: 0,
        Passphrase: "p@ssw0rd123456",
    };

    const messageHeader: MessageHeader = {
        MessageCategory: MessageCategoryType.Payment,
        MessageClass: MessageClassType.Service,
        MessageType: MessageType.Request,
        POIID: "V400m-123456789",
        ProtocolVersion: "3.0",
        SaleID: "test-sale-id",
        ServiceID: "test-service-id",
    };

    describe("encrypt and decrypt roundtrip", () => {
        test("should encrypt and decrypt a message successfully", () => {
            const originalMessage = JSON.stringify({ test: "data", amount: 1000 });

            const encrypted = NexoCrypto.encrypt(messageHeader, originalMessage, validSecurityKey);

            expect(encrypted.NexoBlob).toBeTruthy();
            expect(encrypted.SecurityTrailer).toBeTruthy();
            expect(encrypted.SecurityTrailer.Hmac).toBeTruthy();
            expect(encrypted.SecurityTrailer.Nonce).toBeTruthy();
            expect(encrypted.SecurityTrailer.KeyIdentifier).toBe(validSecurityKey.KeyIdentifier);
            expect(encrypted.SecurityTrailer.KeyVersion).toBe(validSecurityKey.KeyVersion);
            expect(encrypted.SecurityTrailer.AdyenCryptoVersion).toBe(validSecurityKey.AdyenCryptoVersion);
            expect(encrypted.MessageHeader).toBe(messageHeader);

            const nexoCrypto = new NexoCrypto();
            const decrypted = nexoCrypto.decrypt(encrypted, validSecurityKey);
            expect(decrypted).toBe(originalMessage);
        });
    });

    describe("validateSecurityKey", () => {
        test("should throw InvalidSecurityKeyException for missing Passphrase", () => {
            const invalidKey: SecurityKey = {
                AdyenCryptoVersion: 0,
                KeyIdentifier: "id",
                KeyVersion: 0,
                Passphrase: "",
            };

            const nexoCrypto = new NexoCrypto();
            const encrypted = NexoCrypto.encrypt(messageHeader, "test", validSecurityKey);

            expect(() => nexoCrypto.decrypt(encrypted, invalidKey))
                .toThrow(InvalidSecurityKeyException);
        });

        test("should throw InvalidSecurityKeyException for missing KeyIdentifier", () => {
            const invalidKey: SecurityKey = {
                AdyenCryptoVersion: 0,
                KeyIdentifier: "",
                KeyVersion: 0,
                Passphrase: "p@ssw0rd123456",
            };

            const nexoCrypto = new NexoCrypto();
            const encrypted = NexoCrypto.encrypt(messageHeader, "test", validSecurityKey);

            expect(() => nexoCrypto.decrypt(encrypted, invalidKey))
                .toThrow(InvalidSecurityKeyException);
        });

        test("should throw InvalidSecurityKeyException for NaN KeyVersion", () => {
            const invalidKey = {
                AdyenCryptoVersion: 0,
                KeyIdentifier: "id",
                KeyVersion: NaN,
                Passphrase: "p@ssw0rd123456",
            } as SecurityKey;

            const nexoCrypto = new NexoCrypto();
            const encrypted = NexoCrypto.encrypt(messageHeader, "test", validSecurityKey);

            expect(() => nexoCrypto.decrypt(encrypted, invalidKey))
                .toThrow(InvalidSecurityKeyException);
        });

        test("should throw InvalidSecurityKeyException for NaN AdyenCryptoVersion", () => {
            const invalidKey = {
                AdyenCryptoVersion: NaN,
                KeyIdentifier: "id",
                KeyVersion: 0,
                Passphrase: "p@ssw0rd123456",
            } as SecurityKey;

            const nexoCrypto = new NexoCrypto();
            const encrypted = NexoCrypto.encrypt(messageHeader, "test", validSecurityKey);

            expect(() => nexoCrypto.decrypt(encrypted, invalidKey))
                .toThrow(InvalidSecurityKeyException);
        });
    });

    describe("HMAC validation failure", () => {
        test("should throw NexoCryptoException for tampered NexoBlob", () => {
            const encrypted = NexoCrypto.encrypt(messageHeader, "original message", validSecurityKey);

            // Tamper with the encrypted blob
            const tamperedBlob = Buffer.from(encrypted.NexoBlob, "base64");
            tamperedBlob[0] = tamperedBlob[0] ^ 0xFF;
            encrypted.NexoBlob = tamperedBlob.toString("base64");

            const nexoCrypto = new NexoCrypto();
            expect(() => nexoCrypto.decrypt(encrypted, validSecurityKey)).toThrow();
        });
    });

    describe("InvalidSecurityKeyException", () => {
        test("should have correct name and message", () => {
            const exception = new InvalidSecurityKeyException("test message");
            expect(exception.name).toBe("InvalidSecurityKeyException");
            expect(exception.message).toBe("test message");
        });
    });
});
