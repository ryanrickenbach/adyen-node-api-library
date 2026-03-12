import Config, { EnvironmentEnum, RegionEnum, TERMINAL_API_ENDPOINTS_MAP } from "../config";

describe("Config", () => {
    describe("constructor", () => {
        it("should create config with default values when no options provided", () => {
            const config = new Config();
            expect(config.connectionTimeoutMillis).toBe(30000);
            expect(config.enable308Redirect).toBe(true);
            expect(config.apiKey).toBeUndefined();
            expect(config.username).toBeUndefined();
            expect(config.password).toBeUndefined();
            expect(config.environment).toBeUndefined();
            expect(config.certificatePath).toBeUndefined();
            expect(config.terminalApiCloudEndpoint).toBeUndefined();
            expect(config.terminalApiLocalEndpoint).toBeUndefined();
            expect(config.marketPayEndpoint).toBeUndefined();
            expect(config.region).toBeUndefined();
            expect(config.liveEndpointUrlPrefix).toBeUndefined();
        });

        it("should set all optional fields when provided", () => {
            const config = new Config({
                username: "user",
                password: "pass",
                environment: EnvironmentEnum.LIVE,
                marketPayEndpoint: "https://market.example.com",
                applicationName: "TestApp",
                apiKey: "api_key_123",
                connectionTimeoutMillis: 5000,
                certificatePath: "/path/to/cert.pem",
                terminalApiCloudEndpoint: "https://cloud.example.com",
                terminalApiLocalEndpoint: "https://local.example.com",
                liveEndpointUrlPrefix: "prefix123",
                region: RegionEnum.US,
                enable308Redirect: false,
            });

            expect(config.username).toBe("user");
            expect(config.password).toBe("pass");
            expect(config.environment).toBe(EnvironmentEnum.LIVE);
            expect(config.marketPayEndpoint).toBe("https://market.example.com");
            expect(config.applicationName).toBe("TestApp");
            expect(config.apiKey).toBe("api_key_123");
            expect(config.connectionTimeoutMillis).toBe(5000);
            expect(config.certificatePath).toBe("/path/to/cert.pem");
            expect(config.terminalApiCloudEndpoint).toBe("https://cloud.example.com");
            expect(config.terminalApiLocalEndpoint).toBe("https://local.example.com");
            expect(config.liveEndpointUrlPrefix).toBe("prefix123");
            expect(config.region).toBe(RegionEnum.US);
            expect(config.enable308Redirect).toBe(false);
        });

        it("should not set optional fields when values are empty strings", () => {
            const config = new Config({
                username: "",
                password: "",
                apiKey: "",
                certificatePath: "",
                marketPayEndpoint: "",
                terminalApiCloudEndpoint: "",
                terminalApiLocalEndpoint: "",
                liveEndpointUrlPrefix: "",
            });

            expect(config.username).toBeUndefined();
            expect(config.password).toBeUndefined();
            expect(config.apiKey).toBeUndefined();
            expect(config.certificatePath).toBeUndefined();
            expect(config.marketPayEndpoint).toBeUndefined();
            expect(config.terminalApiCloudEndpoint).toBeUndefined();
            expect(config.terminalApiLocalEndpoint).toBeUndefined();
            expect(config.liveEndpointUrlPrefix).toBeUndefined();
        });
    });

    describe("isEnvironmentValid", () => {
        it("should return true for TEST environment", () => {
            expect(Config.isEnvironmentValid(EnvironmentEnum.TEST)).toBe(true);
        });

        it("should return true for LIVE environment", () => {
            expect(Config.isEnvironmentValid(EnvironmentEnum.LIVE)).toBe(true);
        });

        it("should return false for invalid environment", () => {
            expect(Config.isEnvironmentValid("INVALID" as EnvironmentEnum)).toBe(false);
        });
    });

    describe("isRegionValid", () => {
        it("should return true for all valid regions", () => {
            expect(Config.isRegionValid(RegionEnum.EU)).toBe(true);
            expect(Config.isRegionValid(RegionEnum.AU)).toBe(true);
            expect(Config.isRegionValid(RegionEnum.US)).toBe(true);
            expect(Config.isRegionValid(RegionEnum.APSE)).toBe(true);
        });

        it("should return false for invalid region", () => {
            expect(Config.isRegionValid("INVALID" as RegionEnum)).toBe(false);
        });
    });

    describe("getTerminalApiEndpoint", () => {
        it("should return EU endpoint for EU region", () => {
            expect(Config.getTerminalApiEndpoint(RegionEnum.EU)).toBe(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.EU]);
        });

        it("should return US endpoint for US region", () => {
            expect(Config.getTerminalApiEndpoint(RegionEnum.US)).toBe(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.US]);
        });

        it("should return AU endpoint for AU region", () => {
            expect(Config.getTerminalApiEndpoint(RegionEnum.AU)).toBe(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.AU]);
        });

        it("should return APSE endpoint for APSE region", () => {
            expect(Config.getTerminalApiEndpoint(RegionEnum.APSE)).toBe(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.APSE]);
        });

        it("should fall back to EU endpoint for invalid region", () => {
            expect(Config.getTerminalApiEndpoint("INVALID" as RegionEnum)).toBe(TERMINAL_API_ENDPOINTS_MAP[RegionEnum.EU]);
        });
    });
});
