import Config, {
    EnvironmentEnum,
    RegionEnum,
    TERMINAL_API_ENDPOINT_TEST,
    TERMINAL_API_ENDPOINTS_MAP
} from "../config";

describe("Config", () => {

    describe("constructor", () => {
        it("should create config with default values when no options provided", () => {
            const config = new Config();
            expect(config.username).toBeUndefined();
            expect(config.password).toBeUndefined();
            expect(config.environment).toBeUndefined();
            expect(config.marketPayEndpoint).toBeUndefined();
            expect(config.applicationName).toBeUndefined();
            expect(config.apiKey).toBeUndefined();
            expect(config.connectionTimeoutMillis).toBe(30000);
            expect(config.certificatePath).toBeUndefined();
            expect(config.terminalApiCloudEndpoint).toBeUndefined();
            expect(config.terminalApiLocalEndpoint).toBeUndefined();
            expect(config.liveEndpointUrlPrefix).toBeUndefined();
            expect(config.region).toBeUndefined();
            expect(config.enable308Redirect).toBe(true);
        });

        it("should set all provided options", () => {
            const config = new Config({
                username: "testUser",
                password: "testPass",
                environment: EnvironmentEnum.TEST,
                marketPayEndpoint: "https://marketpay.example.com",
                applicationName: "myApp",
                apiKey: "AQE-key123",
                connectionTimeoutMillis: 60000,
                certificatePath: "/path/to/cert.pem",
                terminalApiCloudEndpoint: "https://terminal-cloud.example.com",
                terminalApiLocalEndpoint: "https://terminal-local.example.com",
                liveEndpointUrlPrefix: "mycompany",
                region: RegionEnum.US,
                enable308Redirect: false
            });

            expect(config.username).toBe("testUser");
            expect(config.password).toBe("testPass");
            expect(config.environment).toBe(EnvironmentEnum.TEST);
            expect(config.marketPayEndpoint).toBe("https://marketpay.example.com");
            expect(config.applicationName).toBe("myApp");
            expect(config.apiKey).toBe("AQE-key123");
            expect(config.connectionTimeoutMillis).toBe(60000);
            expect(config.certificatePath).toBe("/path/to/cert.pem");
            expect(config.terminalApiCloudEndpoint).toBe("https://terminal-cloud.example.com");
            expect(config.terminalApiLocalEndpoint).toBe("https://terminal-local.example.com");
            expect(config.liveEndpointUrlPrefix).toBe("mycompany");
            expect(config.region).toBe(RegionEnum.US);
            expect(config.enable308Redirect).toBe(false);
        });

        it("should default connectionTimeoutMillis to 30000 when not provided", () => {
            const config = new Config({ apiKey: "key" });
            expect(config.connectionTimeoutMillis).toBe(30000);
        });

        it("should allow connectionTimeoutMillis to be set to 0", () => {
            const config = new Config({ connectionTimeoutMillis: 0 });
            expect(config.connectionTimeoutMillis).toBe(0);
        });

        it("should default enable308Redirect to true when not provided", () => {
            const config = new Config({ apiKey: "key" });
            expect(config.enable308Redirect).toBe(true);
        });

        it("should allow enable308Redirect to be set to false", () => {
            const config = new Config({ enable308Redirect: false });
            expect(config.enable308Redirect).toBe(false);
        });

        it("should set certificatePath when provided", () => {
            const config = new Config({ certificatePath: "/certs/adyen.pem" });
            expect(config.certificatePath).toBe("/certs/adyen.pem");
        });

        it("should set terminalApiCloudEndpoint when provided", () => {
            const config = new Config({ terminalApiCloudEndpoint: "https://custom-cloud.adyen.com" });
            expect(config.terminalApiCloudEndpoint).toBe("https://custom-cloud.adyen.com");
        });

        it("should set terminalApiLocalEndpoint when provided", () => {
            const config = new Config({ terminalApiLocalEndpoint: "https://192.168.1.100:8443" });
            expect(config.terminalApiLocalEndpoint).toBe("https://192.168.1.100:8443");
        });

        it("should set marketPayEndpoint when provided", () => {
            const config = new Config({ marketPayEndpoint: "https://cal-test.adyen.com/cal/services" });
            expect(config.marketPayEndpoint).toBe("https://cal-test.adyen.com/cal/services");
        });
    });

    describe("isEnvironmentValid", () => {
        it("should return true for LIVE environment", () => {
            expect(Config.isEnvironmentValid(EnvironmentEnum.LIVE)).toBe(true);
        });

        it("should return true for TEST environment", () => {
            expect(Config.isEnvironmentValid(EnvironmentEnum.TEST)).toBe(true);
        });

        it("should return false for an invalid environment string", () => {
            // @ts-expect-error purposely passing invalid value
            expect(Config.isEnvironmentValid("INVALID")).toBe(false);
        });

        it("should return false for undefined", () => {
            // @ts-expect-error purposely passing undefined
            expect(Config.isEnvironmentValid(undefined)).toBe(false);
        });

        it("should return false for null", () => {
            // @ts-expect-error purposely passing null
            expect(Config.isEnvironmentValid(null)).toBe(false);
        });
    });

    describe("isRegionValid", () => {
        it("should return true for EU region", () => {
            expect(Config.isRegionValid(RegionEnum.EU)).toBe(true);
        });

        it("should return true for AU region", () => {
            expect(Config.isRegionValid(RegionEnum.AU)).toBe(true);
        });

        it("should return true for US region", () => {
            expect(Config.isRegionValid(RegionEnum.US)).toBe(true);
        });

        it("should return true for APSE region", () => {
            expect(Config.isRegionValid(RegionEnum.APSE)).toBe(true);
        });

        it("should return false for an invalid region string", () => {
            // @ts-expect-error purposely passing invalid value
            expect(Config.isRegionValid("INVALID")).toBe(false);
        });

        it("should return false for undefined", () => {
            // @ts-expect-error purposely passing undefined
            expect(Config.isRegionValid(undefined)).toBe(false);
        });

        it("should return false for null", () => {
            // @ts-expect-error purposely passing null
            expect(Config.isRegionValid(null)).toBe(false);
        });
    });

    describe("getTerminalApiEndpoint", () => {
        it("should return EU endpoint for EU region", () => {
            expect(Config.getTerminalApiEndpoint(RegionEnum.EU)).toBe("https://terminal-api-live.adyen.com");
        });

        it("should return AU endpoint for AU region", () => {
            expect(Config.getTerminalApiEndpoint(RegionEnum.AU)).toBe("https://terminal-api-live-au.adyen.com");
        });

        it("should return US endpoint for US region", () => {
            expect(Config.getTerminalApiEndpoint(RegionEnum.US)).toBe("https://terminal-api-live-us.adyen.com");
        });

        it("should return APSE endpoint for APSE region", () => {
            expect(Config.getTerminalApiEndpoint(RegionEnum.APSE)).toBe("https://terminal-api-live-apse.adyen.com");
        });

        it("should fall back to EU endpoint for an invalid region", () => {
            // @ts-expect-error purposely passing invalid value
            expect(Config.getTerminalApiEndpoint("INVALID")).toBe("https://terminal-api-live.adyen.com");
        });
    });

    describe("exported constants", () => {
        it("should export the correct test endpoint", () => {
            expect(TERMINAL_API_ENDPOINT_TEST).toBe("https://terminal-api-test.adyen.com");
        });

        it("should export TERMINAL_API_ENDPOINTS_MAP with all regions", () => {
            expect(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.EU]).toBe("https://terminal-api-live.adyen.com");
            expect(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.AU]).toBe("https://terminal-api-live-au.adyen.com");
            expect(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.US]).toBe("https://terminal-api-live-us.adyen.com");
            expect(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.APSE]).toBe("https://terminal-api-live-apse.adyen.com");
        });

        it("should have entries for exactly 4 regions", () => {
            expect(Object.keys(TERMINAL_API_ENDPOINTS_MAP)).toHaveLength(4);
        });
    });

    describe("enums", () => {
        it("should have correct EnvironmentEnum values", () => {
            expect(EnvironmentEnum.LIVE).toBe("LIVE");
            expect(EnvironmentEnum.TEST).toBe("TEST");
            expect(Object.keys(EnvironmentEnum)).toHaveLength(2);
        });

        it("should have correct RegionEnum values", () => {
            expect(RegionEnum.EU).toBe("EU");
            expect(RegionEnum.AU).toBe("AU");
            expect(RegionEnum.US).toBe("US");
            expect(RegionEnum.APSE).toBe("APSE");
            expect(Object.keys(RegionEnum)).toHaveLength(4);
        });
    });
});
