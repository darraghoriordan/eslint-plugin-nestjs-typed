import {RuleTester} from "@typescript-eslint/rule-tester";
import {getFixturesRootDirectory} from "../../testing/fixtureSetup.js";
import rule from "./shouldSpecifyForbidUnknownValuesRule.js";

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

ruleTester.run("validation-pipe-should-use-forbid-unknown", rule, {
    valid: [
        {
            code: `const opts: ValidationPipeOptions = {forbidUnknownValues:true};`,
        },
        {code: `const opts = {...other} satisfies ValidationPipeOptions;`},

        {code: "const options = config as ValidationPipeOptions;"},
        {
            code: `
            const options = {
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            } as ValidationPipeOptions;
    
            const validationPipeA = new ValidationPipe(options);
    
            const validationPipeB = new ValidationPipe({
                transform: true,
                skipMissingProperties: false,
                whitelist: true,
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            });   
    `,
        },
        {
            code: `
            const options = {
                forbidNonWhitelisted: true,
            } as ThisIsNotAValidationPipeOptionsClass;
    
            const validationPipeA = new ValidationPipe(options);
    
            const validationPipeB = new ValidationPipe({
                transform: true,
                skipMissingProperties: false,
                whitelist: true,
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            });   
    `,
        },
        {
            // ignore spread options for validation pipe
            code: `
            const options = {
                forbidNonWhitelisted: true,
            } as ThisIsNotAValidationPipeOptionsClass;
    
            const validationPipeA = new ValidationPipe({...options});
    
            const validationPipeB = new ValidationPipe({
                transform: true,
                skipMissingProperties: false,
                whitelist: true,
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            });   
    `,
        },
        {
            code: `
            const options = {
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            } as ValidationPipeOptions;
    
            const validationPipeA = new ValidationPipe(options);
    
            const validationPipeB = new ThisIsNotAValidationPipeClass({
                transform: true,
                skipMissingProperties: false,
                whitelist: true,
                forbidNonWhitelisted: true
            });   
    `,
        },
        {
            code: `
            const options = {
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            } as ValidationPipeOptions;
    
            const validationPipeA = new ValidationPipe(options);
    
            const validationPipeB = new ValidationPipe();   
    `,
        },
    ],
    invalid: [
        {
            code: `const opts: ValidationPipeOptions = {forbidUnknownValues:false};`,
            errors: [{messageId: "shouldSpecifyForbidUnknownValues"}],
        },
        {
            code: `const opts = {whitelist:true} satisfies ValidationPipeOptions;`,
            errors: [{messageId: "shouldSpecifyForbidUnknownValues"}],
        },

        {
            code: `
            const options = {
                forbidNonWhitelisted: true,
            } as ValidationPipeOptions;
    
            const validationPipeA = new ValidationPipe(options);
    
            const validationPipeB = new ValidationPipe({
                transform: true,
                skipMissingProperties: false,
                whitelist: true,
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            });   
    `,
            errors: [
                {
                    messageId: "shouldSpecifyForbidUnknownValues",
                },
            ],
        },
        {
            code: `
            const options = {
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            } as ValidationPipeOptions;
    
            const validationPipeA = new ValidationPipe(options);
    
            const validationPipeB = new ValidationPipe({
                transform: true,
                skipMissingProperties: false,
                whitelist: true,
                forbidNonWhitelisted: true
            });   
    `,
            errors: [
                {
                    messageId: "shouldSpecifyForbidUnknownValues",
                },
            ],
        },
        {
            code: `
            const options = {
                forbidNonWhitelisted: true,
                forbidUnknownValues: true,
            } as ValidationPipeOptions;
    
            const validationPipeA = new ValidationPipe(options);
    
            const validationPipeB = new ValidationPipe({});   
    `,
            errors: [
                {
                    messageId: "shouldSpecifyForbidUnknownValues",
                },
            ],
        },
    ],
});
