import {AST_NODE_TYPES, TSESTree} from "@typescript-eslint/utils";
import {NestProvidedInjectablesMap} from "./models/NestProvidedInjectablesMap.js";
import {findProperty} from "../ast.js";
import {collectProvider} from "./nestProviderAstParser.js";

export function collectModule(
    node: TSESTree.ClassDeclaration,
    result: NestProvidedInjectablesMap
): void {
    for (const {expression} of node.decorators) {
        if (
            expression.type !== AST_NODE_TYPES.CallExpression ||
            expression.callee.type !== AST_NODE_TYPES.Identifier ||
            expression.callee.name !== "Module"
        )
            continue;
        const metadata = expression.arguments[0];
        if (metadata?.type !== AST_NODE_TYPES.ObjectExpression) continue;
        for (const key of ["providers", "controllers"] as const) {
            const entries = findProperty(metadata, key)?.value;
            if (entries?.type !== AST_NODE_TYPES.ArrayExpression) continue;
            for (const entry of entries.elements) {
                if (entry?.type === AST_NODE_TYPES.Identifier)
                    result[key].add(entry.name);
                if (
                    key === "providers" &&
                    entry?.type === AST_NODE_TYPES.ObjectExpression
                )
                    collectProvider(entry, result.providers);
            }
        }
    }
}
