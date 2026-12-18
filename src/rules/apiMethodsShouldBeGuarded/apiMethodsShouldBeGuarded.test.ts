import {RuleTester} from "@typescript-eslint/rule-tester";
import {getFixturesRootDirectory} from "../../testing/fixtureSetup.js";
import rule from "./apiMethodsShouldBeGuarded.js";

const tsRootDirectory = getFixturesRootDirectory();
const ruleTester = new RuleTester({
    languageOptions: {
        parserOptions: {
            ecmaVersion: 2015,
            tsconfigRootDir: tsRootDirectory,
            project: "./tsconfig.json",
        },
    },
});

ruleTester.run("api-methods-should-be-guarded", rule, {
    valid: [
        {
            code: `class TestClass {
                @Get()
                @UseGuards(AuthGuard('jwt'))
                public getAll(): Promise<string[]> {
                    return [];
                }
            }`,
        },
        {
            code: `
                @UseGuards(AuthGuard('jwt'))
                class TestClass {
                @Get()
                public getAll(): Promise<string[]> {
                    return [];
                }
            }`,
        },
        {
            code: `class TestClass {
                @Post()
                @UseGuards(MyCustomGuard('hand-gestures'))
                public getAll(): Promise<string[]> {
                    return [];
                }
            }`,
        },
        {
            // not an api decorated class
            code: `class TestClass {
                public getAll(): Promise<string[]> {
                    return [];
                }
            }`,
        },
    ],
    invalid: [
        {
            code: `@Controller() class C { @Sse() stream() {} }`,
            errors: [{messageId: "apiMethodsShouldBeGuarded"}],
        },

        {
            code: `class TestClass {
                @Get()
                public getAll(): Promise<string[]> {
                    return [];
                }
            }`,
            errors: [
                {
                    messageId: "apiMethodsShouldBeGuarded",
                },
            ],
        },
        {
            code: `class TestClass {
                @All()
                public getAll(): Promise<string[]> {
                    return [];
                }
            }`,
            errors: [
                {
                    messageId: "apiMethodsShouldBeGuarded",
                },
            ],
        },
        {
            code: `class TestClass {
                @Post('can-register')
                @ApiOperation({ summary: 'Check if registration is available by Company name' })
                async canRegister(
                    @Body() { companyName }: CompanyCanRegisterDto,
                    @Query('countryCode') countryCode?: string,
                ): Promise<TResultResponse<boolean>> {
                    const result = await this.companiesService.canRegisterName(companyName, countryCode)

                    return { result }
                }
            }`,
            errors: [{messageId: "apiMethodsShouldBeGuarded"}],
        },
    ],
});
