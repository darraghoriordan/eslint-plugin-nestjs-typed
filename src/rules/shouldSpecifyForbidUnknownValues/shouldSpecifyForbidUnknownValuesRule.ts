import {TSESTree, AST_NODE_TYPES} from "@typescript-eslint/utils";
import {createRule} from "../../utils/createRule.js";
import {findProperty} from "../../utils/ast.js";

function checkObjectExpression(options: TSESTree.ObjectExpression): boolean {
    if (
        options.properties.some(
            (p) => p.type === AST_NODE_TYPES.SpreadElement || p.computed
        )
    )
        return false;
    const value = findProperty(options, "forbidUnknownValues")?.value;
    return (
        !value ||
        (value.type === AST_NODE_TYPES.Literal && value.value === false)
    );
}

export const shouldTriggerForVariableDeclaratorExpression = (
    node: TSESTree.VariableDeclarator
): boolean => {
    const init = node.init;
    const assertion =
        init?.type === AST_NODE_TYPES.TSAsExpression ||
        init?.type === AST_NODE_TYPES.TSSatisfiesExpression
            ? init
            : undefined;
    const annotation =
        assertion?.typeAnnotation ?? node.id.typeAnnotation?.typeAnnotation;
    const options = assertion?.expression ?? init;
    return (
        annotation?.type === AST_NODE_TYPES.TSTypeReference &&
        annotation.typeName.type === AST_NODE_TYPES.Identifier &&
        annotation.typeName.name === "ValidationPipeOptions" &&
        options?.type === AST_NODE_TYPES.ObjectExpression &&
        checkObjectExpression(options)
    );
};

const rule = createRule<[], "shouldSpecifyForbidUnknownValues">({
    name: "validation-pipe-should-use-forbid-unknown",
    meta: {
        docs: {
            description:
                "ValidationPipe should use forbidUnknownValues: true to prevent attacks. See https://cve.mitre.org/cgi-bin/cvename.cgi?name=CVE-2019-18413",
        },
        messages: {
            shouldSpecifyForbidUnknownValues: `Set forbidUnknownValues to true when configuring ValidationPipe.`,
        },
        schema: [],
        hasSuggestions: false,
        type: "suggestion",
    },

    create(context) {
        return {
            NewExpression(node) {
                const options = node.arguments[0];
                if (
                    node.callee.type === AST_NODE_TYPES.Identifier &&
                    node.callee.name === "ValidationPipe" &&
                    options?.type === AST_NODE_TYPES.ObjectExpression &&
                    checkObjectExpression(options)
                ) {
                    context.report({
                        node: node,
                        messageId: "shouldSpecifyForbidUnknownValues",
                    });
                }
            },

            VariableDeclarator(node: TSESTree.VariableDeclarator): void {
                if (shouldTriggerForVariableDeclaratorExpression(node)) {
                    context.report({
                        node: node,
                        messageId: "shouldSpecifyForbidUnknownValues",
                    });
                }
            },
        };
    },
});

export default rule;
