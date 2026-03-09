import HmacValidator from "../utils/hmacValidator";
import { NotificationRequestItem } from "../typings/notification/models";
import { ApiConstants } from "../constants/apiConstants";

const key = "DFB1EB5485895CFA84146406857104ABB4CBCABDC8AAF103A624C8F6A3EAAB00";

describe("HmacValidator - extended coverage", () => {
    let hmacValidator: HmacValidator;

    beforeEach(() => {
        hmacValidator = new HmacValidator();
    });

    describe("validateBankingHMAC - length mismatch path", () => {
        test("should return false when hmacKey length does not match expected signature length", () => {
            // Provide a very short hmacKey that won't match the length of the calculated signature
            const result = hmacValidator.validateBankingHMAC("short", key, "some notification data");
            expect(result).toBe(false);
        });

        test("should return false when hmacKey is empty", () => {
            const result = hmacValidator.validateBankingHMAC("", key, "some notification data");
            expect(result).toBe(false);
        });
    });

    describe("validateHMACSignature - length mismatch path", () => {
        test("should return false when hmacSignature length does not match expected", () => {
            const result = hmacValidator.validateHMACSignature(key, "short", "some data");
            expect(result).toBe(false);
        });

        test("should return false when hmacSignature is empty", () => {
            const result = hmacValidator.validateHMACSignature(key, "", "some data");
            expect(result).toBe(false);
        });

        test("should return true for valid signature", () => {
            const data = "test notification payload";
            const signature = hmacValidator.calculateHmac(data, key);
            const result = hmacValidator.validateHMACSignature(key, signature, data);
            expect(result).toBe(true);
        });

        test("should return false for tampered data", () => {
            const data = "test notification payload";
            const signature = hmacValidator.calculateHmac(data, key);
            const result = hmacValidator.validateHMACSignature(key, signature, "tampered data");
            expect(result).toBe(false);
        });
    });

    describe("validateHMAC - undefined/missing additionalData", () => {
        test("should throw when additionalData is undefined", () => {
            const item: NotificationRequestItem = {
                pspReference: "psp",
                originalReference: "orig",
                merchantAccountCode: "merchant",
                merchantReference: "ref",
                amount: { currency: "EUR", value: 1000 },
                eventCode: NotificationRequestItem.EventCodeEnum.Authorisation,
                eventDate: "2024-01-01T00:00:00Z",
                paymentMethod: "VISA",
                reason: "reason",
                success: NotificationRequestItem.SuccessEnum.True,
            };
            expect(() => hmacValidator.validateHMAC(item, key)).toThrow(
                `Missing ${ApiConstants.HMAC_SIGNATURE}`
            );
        });

        test("should throw when additionalData exists but has no hmacSignature key", () => {
            const item: NotificationRequestItem = {
                pspReference: "psp",
                originalReference: "orig",
                merchantAccountCode: "merchant",
                merchantReference: "ref",
                amount: { currency: "EUR", value: 1000 },
                eventCode: NotificationRequestItem.EventCodeEnum.Authorisation,
                eventDate: "2024-01-01T00:00:00Z",
                paymentMethod: "VISA",
                reason: "reason",
                success: NotificationRequestItem.SuccessEnum.True,
                additionalData: { someOtherKey: "value" },
            };
            expect(() => hmacValidator.validateHMAC(item, key)).toThrow(
                `Missing ${ApiConstants.HMAC_SIGNATURE}`
            );
        });
    });

    describe("validateHMAC - signature length mismatch", () => {
        test("should return false when merchantSign length does not match expected", () => {
            const item: NotificationRequestItem = {
                pspReference: "psp",
                originalReference: "orig",
                merchantAccountCode: "merchant",
                merchantReference: "ref",
                amount: { currency: "EUR", value: 1000 },
                eventCode: NotificationRequestItem.EventCodeEnum.Authorisation,
                eventDate: "2024-01-01T00:00:00Z",
                paymentMethod: "VISA",
                reason: "reason",
                success: NotificationRequestItem.SuccessEnum.True,
                additionalData: { [ApiConstants.HMAC_SIGNATURE]: "x" }, // very short, won't match length
            };
            const result = hmacValidator.validateHMAC(item, key);
            expect(result).toBe(false);
        });
    });

    describe("isNotificationRequestItem - type guard", () => {
        test("should identify NotificationRequestItem (non-string values)", () => {
            const dataToSign = {
                pspReference: "psp",
                originalReference: "orig",
                merchantAccountCode: "merchant",
                merchantReference: "ref",
                amount: { currency: "EUR", value: 1000 },
                eventCode: "AUTH",
                success: "true",
            } as unknown as NotificationRequestItem;

            // getDataToSign uses isNotificationRequestItem internally
            const data = hmacValidator.getDataToSign(dataToSign);
            // For NotificationRequestItem, it joins specific fields with ":"
            expect(data).toContain("psp:orig:merchant:ref");
        });

        test("should identify plain key-value object (all string values)", () => {
            const plainData = { merchantAccount: "ACC", currencyCode: "EUR" };
            const data = hmacValidator.getDataToSign(plainData);
            // For plain objects, it sorts keys and joins keys then values
            expect(data).toEqual("currencyCode:merchantAccount:EUR:ACC");
        });
    });

    describe("calculateHmac with NotificationRequestItem", () => {
        test("should calculate hmac for notification request item", () => {
            const item: NotificationRequestItem = {
                pspReference: "testPsp",
                originalReference: "testOrig",
                merchantAccountCode: "testMerchant",
                merchantReference: "testRef",
                amount: { currency: "USD", value: 500 },
                eventCode: NotificationRequestItem.EventCodeEnum.Authorisation,
                eventDate: "2024-01-01T00:00:00Z",
                paymentMethod: "MC",
                reason: "test",
                success: NotificationRequestItem.SuccessEnum.True,
                additionalData: { [ApiConstants.HMAC_SIGNATURE]: "placeholder" },
            };

            const hmac = hmacValidator.calculateHmac(item, key);
            expect(hmac).toBeTruthy();
            expect(typeof hmac).toBe("string");
        });
    });
});
