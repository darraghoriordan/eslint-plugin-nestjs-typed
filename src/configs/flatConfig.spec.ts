import {describe, it, expect} from "vitest";
import plugin from "../index.js";
import {Linter} from "eslint";

describe("flat config", () => {
    it("should be assignable to Linter.Config[]", () => {
        const config: Linter.Config[] = [...plugin.configs.flatRecommended];
        expect(config).toBeDefined();
        expect(config.length).toBeGreaterThan(0);
    });

    it("should have the correct structure", () => {
        const config = plugin.configs.flatRecommended;
        // check for some expected properties
        const baseConfig = config.find(
            (c) => c.name === "@darraghor/nestjs-typed/base"
        );
        expect(baseConfig).toBeDefined();
        expect(baseConfig?.plugins?.["@darraghor/nestjs-typed"]).toBeDefined();

        const recommendedConfig = config.find(
            (c) => c.name === "@darraghor/nestjs-typed/recommended"
        );
        expect(recommendedConfig).toBeDefined();
        expect(recommendedConfig?.rules).toBeDefined();
    });

    it("should expose plugin rules and meta at the top level", () => {
        expect(plugin.rules).toBe(plugin.plugin.rules);
        expect(plugin.meta).toBe(plugin.plugin.meta);
        expect(plugin.rules).toHaveProperty("use-dependency-injection");
    });
});

it("disables Swagger checks when flatNoSwagger follows flatRecommended", () => {
    const linter = new Linter();
    const code = `class Example {
        @ApiOperation({summary:"lowercase"}) get(){}
        @ApiProperty({oneOf:[{$ref:getSchemaPath(One)}]}) value!: One;
    }`;
    const base = [
        ...plugin.configs.flatRecommended,
        {
            files: ["**/*.ts"],
            languageOptions: {
                // Lint the in-memory buffer even when CI enables single-run parsing.
                parserOptions: {projectService: true},
            },
        },
    ];
    const filename = "src/fixtures/file.ts";
    expect(linter.verify(code, base, {filename}).map((m) => m.ruleId)).toEqual([
        "@darraghor/nestjs-typed/api-operation-summary-description-capitalized",
        "@darraghor/nestjs-typed/api-property-should-have-api-extra-models",
    ]);
    expect(
        linter.verify(code, [...base, ...plugin.configs.flatNoSwagger], {
            filename,
        })
    ).toEqual([]);
});
