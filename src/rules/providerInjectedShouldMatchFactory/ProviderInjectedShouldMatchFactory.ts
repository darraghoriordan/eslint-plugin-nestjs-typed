import {AST_NODE_TYPES, TSESTree} from "@typescript-eslint/utils";
import {createRule} from "../../utils/createRule.js";

import {findProperty} from "../../utils/ast.js";

export const hasMismatchedInjected = (
    node: TSESTree.ObjectExpression
): boolean => {
    // Spreads may supply or override either property.
    if (
        node.properties.some(
            (p) => p.type === AST_NODE_TYPES.SpreadElement || p.computed
        )
    )
        return false;
    const factory = findProperty(node, "useFactory")?.value;
    if (
        factory?.type !== AST_NODE_TYPES.ArrowFunctionExpression &&
        factory?.type !== AST_NODE_TYPES.FunctionExpression
    )
        return false;
    if (factory.params.some((p) => p.type === AST_NODE_TYPES.RestElement))
        return false;
    const injected = findProperty(node, "inject")?.value;
    if (!injected) return factory.params.length !== 0;
    if (
        injected.type !== AST_NODE_TYPES.ArrayExpression ||
        injected.elements.some(
            (item) => item?.type === AST_NODE_TYPES.SpreadElement
        )
    )
        return false;
    return injected.elements.length !== factory.params.length;
};

const rule = createRule<[], "mainMessage">({
    name: "provided-injected-should-match-factory-parameters",
    meta: {
        docs: {
            description:
                "The injected items in a provider should typically match the parameters to the factory method used",
        },
        messages: {
            mainMessage: `The injected items don't match the factory method parameters, did you forget to add one?`,
        },
        schema: [],
        type: "problem",
    },

    create(context) {
        return {
            "Decorator Property[key.name=providers] > ArrayExpression > ObjectExpression"(
                node: TSESTree.ObjectExpression
            ): void {
                if (hasMismatchedInjected(node)) {
                    context.report({
                        node: node,
                        messageId: "mainMessage",
                    });
                }
            },
            VariableDeclarator(node: TSESTree.VariableDeclarator): void {
                const annotation = node.id.typeAnnotation?.typeAnnotation;
                if (
                    annotation?.type === AST_NODE_TYPES.TSTypeReference &&
                    annotation.typeName.type === AST_NODE_TYPES.Identifier &&
                    annotation.typeName.name === "Provider" &&
                    node.init?.type === AST_NODE_TYPES.ObjectExpression &&
                    hasMismatchedInjected(node.init)
                ) {
                    context.report({
                        node: node,
                        messageId: "mainMessage",
                    });
                }
            },
        };
    },
});

export default rule;
