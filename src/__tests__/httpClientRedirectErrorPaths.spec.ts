import HttpURLConnectionClient from "../httpClient/httpURLConnectionClient";
import Config, { EnvironmentEnum } from "../config";
import HttpClientException from "../httpClient/httpClientException";
import nock from "nock";
import { CheckoutAPI } from "../services";
import Client from "../client";
import { paymentMethodsSuccess } from "../__mocks__/checkout/paymentMethodsSuccess";

/**
 * Security-focused tests for HTTP Client — Redirect & Error Path Coverage (Opportunity #3)
 *
 * Covers remaining gaps NOT already in httpURLConnectionClientTLS.spec.ts:
 * - verifyLocation private method: invalid URL parsing (line 294-296, returns false)
 * - Error response branches: isApiError (lines 224-233), isRequestError (line 234-235),
 *   default exception (line 237), JSON parse failure (lines 239-247)
 * - HTTP status code error handling for various 4xx/5xx codes
 * - Redirect with query string and port preservation
 */

describe("HttpURLConnectionClient - verifyLocation edge cases", () => {
    let httpClient: HttpURLConnectionClient;

    beforeEach(() => {
        httpClient = new HttpURLConnectionClient();
    });

    test("should return false for an invalid URL (exercises catch block line 294-296)", () => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - testing a private method
        const result = httpClient.verifyLocation("not-a-valid-url");
        expect(result).toBe(false);
    });

    test("should return false for an empty string", () => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - testing a private method
        const result = httpClient.verifyLocation("");
        expect(result).toBe(false);
    });

    test("should return true for a valid *.adyen.com URL", () => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - testing a private method
        const result = httpClient.verifyLocation("https://checkout-live.adyen.com/v71/payments");
        expect(result).toBe(true);
    });

    test("should return true for a valid *.adyenpayments.com URL", () => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - testing a private method
        const result = httpClient.verifyLocation("https://checkout.adyenpayments.com/v71/payments");
        expect(result).toBe(true);
    });

    test("should return false for adyen.com without subdomain (bare domain)", () => {
        // The regex requires a dot before adyen.com: /(\.adyen\.com|\.adyenpayments\.com)$/i
        // So bare "adyen.com" should NOT match
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - testing a private method
        const result = httpClient.verifyLocation("https://adyen.com/v71/payments");
        expect(result).toBe(false);
    });

    test("should return false for domain spoofing with prefix (notadyen.com)", () => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - testing a private method
        const result = httpClient.verifyLocation("https://notadyen.com/steal");
        expect(result).toBe(false);
    });

    test("should return false for domain with adyen in path but not hostname", () => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - testing a private method
        const result = httpClient.verifyLocation("https://evil.com/adyen.com");
        expect(result).toBe(false);
    });

    test("should be case-insensitive for domain matching", () => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore - testing a private method
        const result = httpClient.verifyLocation("https://checkout.ADYEN.COM/v71/payments");
        expect(result).toBe(true);
    });
});

describe("HttpURLConnectionClient - Error Response Format Branches", () => {

    beforeEach((): void => {
        nock.cleanAll();
    });

    afterEach((): void => {
        nock.cleanAll();
    });

    test("should create HttpClientException with apiError for API error response (isApiError branch, lines 224-233)", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // API error response with "status" field triggers the isApiError branch
        const apiErrorResponse = {
            status: 403,
            errorCode: "010",
            message: "Not allowed",
            errorType: "security",
            pspReference: "PSP123"
        };

        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(403, apiErrorResponse);

        try {
            await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
            fail("Expected request to throw");
        } catch (e) {
            expect(e).toBeInstanceOf(HttpClientException);
            const exception = e as HttpClientException;
            expect(exception.statusCode).toBe(403);
            expect(exception.errorCode).toBe("010");
            expect(exception.apiError).toBeDefined();
            expect(exception.apiError!.message).toBe("Not allowed");
            expect(exception.message).toContain("Not allowed");
        }
    });

    test("should create Error with response body for request error (isRequestError branch, lines 234-235)", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Response with "errors" field but no "status" field triggers the isRequestError branch
        const requestErrorResponse = {
            errors: [{ message: "validation error", code: "V001" }]
        };

        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(422, requestErrorResponse);

        try {
            await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
            fail("Expected request to throw");
        } catch (e) {
            // The isRequestError branch creates: new Error(response.body)
            expect(e).toBeInstanceOf(Error);
            expect((e as Error).message).toContain("errors");
            expect((e as Error).message).toContain("validation error");
        }
    });

    test("should create default HttpClientException for unrecognized error format (else branch, line 237)", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Response with neither "status" nor "errors" field — triggers the default else branch
        const unknownErrorResponse = {
            code: "UNKNOWN",
            detail: "Something unexpected happened"
        };

        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(500, unknownErrorResponse);

        try {
            await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
            fail("Expected request to throw");
        } catch (e) {
            expect(e).toBeInstanceOf(HttpClientException);
            const exception = e as HttpClientException;
            expect(exception.statusCode).toBe(500);
            expect(exception.message).toContain("HTTP Exception: 500");
        }
    });

    test("should handle malformed JSON error response (catch block, lines 239-247)", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Non-JSON response body triggers JSON.parse failure in the catch block
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(500, "This is not JSON at all <html>Error</html>");

        try {
            await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
            fail("Expected request to throw");
        } catch (e) {
            expect(e).toBeInstanceOf(HttpClientException);
            const exception = e as HttpClientException;
            expect(exception.statusCode).toBe(500);
            // The catch block formats: "HTTP Exception: {statusCode}. Error {parseError} while parsing response: {body}"
            expect(exception.message).toContain("while parsing response");
            expect(exception.responseBody).toContain("This is not JSON at all");
        }
    });

    test("should handle empty error response body", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(502, "");

        try {
            await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
            fail("Expected request to throw");
        } catch (e) {
            expect(e).toBeInstanceOf(HttpClientException);
            const exception = e as HttpClientException;
            expect(exception.statusCode).toBe(502);
        }
    });

    test("should include response headers in HttpClientException for API errors", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        const apiErrorResponse = {
            status: 401,
            errorCode: "000",
            message: "Unauthorized",
            errorType: "security"
        };

        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(401, apiErrorResponse, { "x-custom-header": "test-value" });

        try {
            await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
            fail("Expected request to throw");
        } catch (e) {
            expect(e).toBeInstanceOf(HttpClientException);
            const exception = e as HttpClientException;
            expect(exception.responseHeaders).toBeDefined();
            expect(exception.responseHeaders!["x-custom-header"]).toBe("test-value");
        }
    });
});

describe("HttpURLConnectionClient - Redirect with URL components", () => {

    beforeEach((): void => {
        nock.cleanAll();
    });

    afterEach((): void => {
        nock.cleanAll();
    });

    test("should preserve query string parameters in redirected request", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: true
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Redirect URL includes query parameters
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, "", { "location": "https://checkout-live.adyen.com/v71/paymentMethods?region=eu" });

        nock("https://checkout-live.adyen.com")
            .post("/v71/paymentMethods?region=eu")
            .reply(200, paymentMethodsSuccess);

        const response = await checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" });
        expect(response.paymentMethods).toBeTruthy();
    });

    test("should reject redirect to plain adyenpayments.com without subdomain", async () => {
        const config = new Config({
            apiKey: "test_api_key",
            environment: EnvironmentEnum.TEST,
            enable308Redirect: true
        });
        const adyenClient = new Client(config);
        const checkout = new CheckoutAPI(adyenClient);

        // Plain adyenpayments.com (no subdomain) should NOT match the regex /(\.adyenpayments\.com)$/i
        nock("https://checkout-test.adyen.com/v71")
            .post("/paymentMethods")
            .reply(308, "", { "location": "https://adyenpayments.com/v71/paymentMethods" });

        await expect(
            checkout.PaymentsApi.paymentMethods({ merchantAccount: "testMerchant" })
        ).rejects.toThrow("Redirect to host adyenpayments.com is not allowed.");
    });
});
