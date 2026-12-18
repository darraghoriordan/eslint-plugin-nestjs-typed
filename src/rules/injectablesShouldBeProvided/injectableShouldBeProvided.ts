import {TSESTree} from "@typescript-eslint/utils";
import {createRule} from "../../utils/createRule.js";
import mapper from "../../utils/nestModules/nestProvidedInjectableMapper.js";
import {RegistrationIndex} from "../../utils/nestModules/registrationIndex.js";
import {typedTokenHelpers} from "../../utils/typedTokenHelpers.js";
import {JSONSchema4TypeName} from "@typescript-eslint/utils/json-schema";
import {FileEnumerator} from "../../utils/files/customFileEnumeratorWrapper.js";

const indexes = new Map<string, RegistrationIndex>();

type Options = [
    {
        src: string[];
        filterFromPaths: string[];
    },
];

const defaultOptions = [
    {
        src: ["src/**/*.ts"],
        filterFromPaths: ["dist", "node_modules", ".test.", ".spec."],
    },
] as Options;
const rule = createRule<Options, "injectableInModule" | "controllersInModule">({
    name: "injectable-should-be-provided",
    meta: {
        defaultOptions,
        docs: {
            description:
                "Require injectable classes and controllers to be registered in a Nest module",
        },
        messages: {
            injectableInModule:
                'Injectable "{{name}}" has no provider registration in the configured source files.',
            controllersInModule:
                'Controller "{{name}}" is missing from the controllers array of every scanned module.',
        },
        schema: [
            {
                type: "object" as JSONSchema4TypeName,
                additionalProperties: false,
                properties: {
                    src: {
                        description:
                            "files/paths to be analyzed (only for provided injectable or controller)",
                        type: "array" as JSONSchema4TypeName,
                        minItems: 1,
                        items: {
                            type: "string" as JSONSchema4TypeName,
                            minLength: 1,
                        },
                    },
                    filterFromPaths: {
                        description:
                            "strings to exclude from checks (only for provided injectable or controller)",
                        type: "array" as JSONSchema4TypeName,
                        minItems: 1,
                        items: {
                            type: "string" as JSONSchema4TypeName,
                            minLength: 1,
                        },
                    },
                },
            },
        ],
        type: "problem",
    },

    create(context) {
        const {src, filterFromPaths} = context.options[0];
        const key = JSON.stringify([context.cwd, src, filterFromPaths]);
        let index = indexes.get(key);
        if (!index) {
            index = new RegistrationIndex(
                new FileEnumerator(context.cwd, src, filterFromPaths)
            );
            indexes.set(key, index);
        }
        const registrations = index;
        return {
            Program(node: TSESTree.Program) {
                registrations.update(context.filename, node);
            },
            ClassDeclaration(node: TSESTree.ClassDeclaration) {
                const name = node.id?.name;
                if (
                    !name ||
                    !node.decorators.length ||
                    mapper.isNestInjectableThatIsNeverProvided(node)
                )
                    return;
                for (const [decorator, kind, messageId] of [
                    ["Injectable", "providers", "injectableInModule"],
                    ["Controller", "controllers", "controllersInModule"],
                ] as const) {
                    if (
                        typedTokenHelpers.nodeHasDecoratorsNamed(node, [
                            decorator,
                        ]) &&
                        !registrations.has(
                            kind,
                            name,
                            context.filename,
                            context.sourceCode.parserServices?.program
                        )
                    ) {
                        context.report({
                            node,
                            messageId,
                            data: {name},
                        });
                    }
                }
            },
        };
    },
});

export default rule;
