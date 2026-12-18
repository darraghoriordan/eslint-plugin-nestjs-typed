import {TSESTree} from "@typescript-eslint/utils";
import {createRule} from "../../utils/createRule.js";
import {MODULE_CLASS_DECORATOR} from "../../utils/wellKnownSelectors.js";

// Inspired by https://github.com/angular-eslint/angular-eslint/blob/main/packages/eslint-plugin/src/rules/sort-ngmodule-metadata-arrays.ts

const DEFAULT_LOCALE = "en-US";

export type RuleOptions = [
    {
        locale?: string;
    },
];

const metadataKeys = new Set([
    "controllers",
    "providers",
    "imports",
    "exports",
]);

const getRelevantNodeName = (node: TSESTree.Node | null) => {
    if (node?.type === TSESTree.AST_NODE_TYPES.Identifier) return node.name;
    if (
        node?.type === TSESTree.AST_NODE_TYPES.CallExpression &&
        node.callee.type === TSESTree.AST_NODE_TYPES.MemberExpression &&
        node.callee.object.type === TSESTree.AST_NODE_TYPES.Identifier
    ) {
        return node.callee.object.name;
    }
    return undefined;
};

const defaultLocaleOptions = [
    {
        locale: DEFAULT_LOCALE,
    },
] as RuleOptions;
export default createRule<RuleOptions, "moduleMetadataArraysAreSorted">({
    name: "sort-module-metadata-arrays",
    meta: {
        defaultOptions: defaultLocaleOptions,
        type: "suggestion",
        docs: {
            description:
                "Ensures ASC alphabetical order for `Module` metadata arrays for easy visual scanning",
        },
        fixable: "code",
        schema: [
            {
                type: "object",
                properties: {
                    locale: {
                        type: "string",
                        description: "A string with a BCP 47 language tag.",
                        default: DEFAULT_LOCALE,
                    },
                },
                additionalProperties: false,
            },
        ],
        messages: {
            moduleMetadataArraysAreSorted:
                "`Module` metadata arrays should be sorted in ASC alphabetical order",
        },
    },
    create(context) {
        const {locale} = context.options[0];
        const sourceCode = context.sourceCode;
        return {
            [`${MODULE_CLASS_DECORATOR} > CallExpression > ObjectExpression > Property[computed=false] > ArrayExpression`](
                node: TSESTree.ArrayExpression
            ) {
                const property = node.parent;
                if (
                    property.type !== TSESTree.AST_NODE_TYPES.Property ||
                    property.key.type !== TSESTree.AST_NODE_TYPES.Identifier ||
                    !metadataKeys.has(property.key.name)
                )
                    return;

                // Unsupported entries are barriers. Never move an item across a
                // spread, inline provider, or other expression of unknown order.
                const {elements} = node;
                for (let i = 1; i < elements.length; i++) {
                    const unorderedNode = elements[i - 1];
                    const nextNode = elements[i];
                    if (!unorderedNode || !nextNode) continue;
                    const left = getRelevantNodeName(unorderedNode);
                    const right = getRelevantNodeName(nextNode);
                    if (
                        !left ||
                        !right ||
                        left.localeCompare(right, locale) <= 0
                    )
                        continue;
                    context.report({
                        node: nextNode,
                        messageId: "moduleMetadataArraysAreSorted",
                        fix: (fixer) => [
                            fixer.replaceText(
                                unorderedNode,
                                sourceCode.getText(nextNode)
                            ),
                            fixer.replaceText(
                                nextNode,
                                sourceCode.getText(unorderedNode)
                            ),
                        ],
                    });
                    return;
                }
            },
        };
    },
});
