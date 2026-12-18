import {AST_NODE_TYPES, TSESTree} from "@typescript-eslint/utils";

import {findProperty} from "../ast.js";

export function collectProvider(
    object: TSESTree.ObjectExpression,
    providers: Set<string>
): void {
    const token = findProperty(object, "provide")?.value;
    if (!token) return;
    if (token.type === AST_NODE_TYPES.Identifier) providers.add(token.name);
    const implementation = findProperty(object, "useClass")?.value;
    if (implementation?.type === AST_NODE_TYPES.Identifier)
        providers.add(implementation.name);
}
